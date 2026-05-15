"""
feature-spec.md → feature-spec.docx 변환 스크립트
python-docx 수동 변환 (pandoc 없는 환경용)
"""
import re
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

MD_PATH = r"docs\feature-spec.md"
DOCX_PATH = r"docs\feature-spec.docx"


def add_horizontal_rule(doc):
    """단락 아래 border를 그어 <hr> 효과를 냄"""
    p = doc.add_paragraph()
    pPr = p._p.get_or_add_pPr()
    pBdr = OxmlElement('w:pBdr')
    bottom = OxmlElement('w:bottom')
    bottom.set(qn('w:val'), 'single')
    bottom.set(qn('w:sz'), '6')
    bottom.set(qn('w:space'), '1')
    bottom.set(qn('w:color'), 'CCCCCC')
    pBdr.append(bottom)
    pPr.append(pBdr)
    return p


def set_table_style(table):
    """테이블에 경계선 스타일 적용"""
    tbl = table._tbl
    tblPr = tbl.tblPr if tbl.tblPr is not None else OxmlElement('w:tblPr')
    tblBorders = OxmlElement('w:tblBorders')
    for border_name in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        border = OxmlElement(f'w:{border_name}')
        border.set(qn('w:val'), 'single')
        border.set(qn('w:sz'), '4')
        border.set(qn('w:space'), '0')
        border.set(qn('w:color'), '999999')
        tblBorders.append(border)
    tblPr.append(tblBorders)


def parse_inline(run_or_para, text, para=None):
    """
    인라인 마크다운(**bold**, `code`)을 파싱해 run으로 추가.
    para가 있으면 para에 run을 추가, 없으면 plain text 반환.
    """
    if para is None:
        # 단순 텍스트 정제 (테이블 셀용)
        text = re.sub(r'\*\*(.+?)\*\*', r'\1', text)
        text = re.sub(r'`(.+?)`', r'\1', text)
        return text.strip()

    # 패턴: **bold** 또는 `code`
    pattern = re.compile(r'(\*\*(.+?)\*\*|`(.+?)`)')
    last = 0
    for m in pattern.finditer(text):
        # 앞 일반 텍스트
        if m.start() > last:
            para.add_run(text[last:m.start()])
        if m.group(0).startswith('**'):
            run = para.add_run(m.group(2))
            run.bold = True
        else:
            run = para.add_run(m.group(3))
            run.font.name = 'Courier New'
            run.font.size = Pt(9)
        last = m.end()
    if last < len(text):
        para.add_run(text[last:])


def parse_table(doc, lines, start_idx):
    """마크다운 테이블을 docx 테이블로 변환. 마지막 소비 인덱스 반환."""
    rows = []
    i = start_idx
    while i < len(lines):
        line = lines[i].strip()
        if line.startswith('|'):
            rows.append([c.strip() for c in line.strip('|').split('|')])
            i += 1
        else:
            break

    if len(rows) < 2:
        return i

    # 두 번째 줄이 구분선이면 제거 (|---|---|)
    if all(re.match(r'^[-: ]+$', c) for c in rows[1]):
        header = rows[0]
        data_rows = rows[2:]
    else:
        header = rows[0]
        data_rows = rows[1:]

    col_count = len(header)
    table = doc.add_table(rows=1, cols=col_count)
    set_table_style(table)
    table.style = 'Table Grid'

    # 헤더 행
    hdr_cells = table.rows[0].cells
    for j, cell_text in enumerate(header):
        hdr_cells[j].text = parse_inline(None, cell_text)
        for run in hdr_cells[j].paragraphs[0].runs:
            run.bold = True

    # 데이터 행
    for row_data in data_rows:
        row_cells = table.add_row().cells
        for j, cell_text in enumerate(row_data[:col_count]):
            row_cells[j].text = parse_inline(None, cell_text)

    doc.add_paragraph()  # 테이블 뒤 빈 줄
    return i


def convert(md_path, docx_path):
    with open(md_path, encoding='utf-8') as f:
        raw = f.read()

    doc = Document()

    # 기본 폰트 설정
    style = doc.styles['Normal']
    style.font.name = 'Malgun Gothic'
    style.font.size = Pt(10)

    lines = raw.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]

        # HTML 주석 스킵
        if line.strip().startswith('<!--') and line.strip().endswith('-->'):
            i += 1
            continue

        # 수평선 ---
        if re.match(r'^-{3,}\s*$', line.strip()):
            add_horizontal_rule(doc)
            i += 1
            continue

        # 제목 H1~H4
        heading_match = re.match(r'^(#{1,4})\s+(.*)', line)
        if heading_match:
            level = len(heading_match.group(1))
            title_text = heading_match.group(2)
            # 인라인 마크다운 제거
            title_text = re.sub(r'\*\*(.+?)\*\*', r'\1', title_text)
            title_text = re.sub(r'`(.+?)`', r'\1', title_text)
            doc.add_heading(title_text, level=level)
            i += 1
            continue

        # blockquote > ...
        if line.strip().startswith('>'):
            quote_text = re.sub(r'^>\s?', '', line.strip())
            quote_text = re.sub(r'\*\*(.+?)\*\*', r'\1', quote_text)
            p = doc.add_paragraph(style='Intense Quote')
            p.add_run(quote_text)
            i += 1
            continue

        # 테이블
        if line.strip().startswith('|'):
            i = parse_table(doc, lines, i)
            continue

        # 글머리 기호 - ...
        if re.match(r'^\s*[-*]\s+', line):
            text = re.sub(r'^\s*[-*]\s+', '', line)
            text = re.sub(r'\*\*(.+?)\*\*', r'\1', text)
            text = re.sub(r'`(.+?)`', r'\1', text)
            p = doc.add_paragraph(style='List Bullet')
            p.add_run(text)
            i += 1
            continue

        # 빈 줄
        if line.strip() == '':
            i += 1
            continue

        # 일반 단락
        p = doc.add_paragraph()
        parse_inline(None, line, para=p)
        i += 1

    doc.save(docx_path)
    print(f"저장 완료: {docx_path}")


if __name__ == '__main__':
    convert(MD_PATH, DOCX_PATH)
