'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

// ────────────────────────────────────────────────────────────
// Types & Sample Data
// ────────────────────────────────────────────────────────────

type ContentType = 'VIDEO' | 'PDF' | 'QUIZ';

interface QuizOption {
  id: number;
  text: string;
}

interface Content {
  id: string;
  type: ContentType;
  title: string;
  /** VIDEO: mp4 URL, PDF: pdf URL, QUIZ: null */
  url?: string;
  quiz?: {
    question: string;
    options: QuizOption[];
    answerId: number;
  };
  completed: boolean;
}

interface Session {
  order: number;
  title: string;
  contents: Content[];
}

const SAMPLE_SESSIONS: Session[] = [
  {
    order: 1,
    title: '개발 환경 구성 & 기초',
    contents: [
      {
        id: 's1-c1',
        type: 'VIDEO',
        title: '1-1. 개발 환경 설치',
        url: 'https://sample-videos.com/video321/mp4/720/big_buck_bunny_720p_1mb.mp4',
        completed: true,
      },
      {
        id: 's1-c2',
        type: 'QUIZ',
        title: '1-2. 기초 확인 퀴즈',
        quiz: {
          question: 'Next.js App Router에서 서버 컴포넌트의 기본 동작은 무엇인가요?',
          options: [
            { id: 1, text: '클라이언트에서만 렌더링된다.' },
            { id: 2, text: '서버에서 렌더링되어 HTML을 전송한다.' },
            { id: 3, text: '브라우저에서 JavaScript로만 동작한다.' },
            { id: 4, text: '항상 use client 지시자가 필요하다.' },
          ],
          answerId: 2,
        },
        completed: true,
      },
    ],
  },
  {
    order: 2,
    title: '컴포넌트 설계와 상태관리',
    contents: [
      {
        id: 's2-c1',
        type: 'VIDEO',
        title: '2-1. useState & useReducer',
        url: 'https://sample-videos.com/video321/mp4/720/big_buck_bunny_720p_1mb.mp4',
        completed: true,
      },
      {
        id: 's2-c2',
        type: 'PDF',
        title: '2-2. 상태관리 패턴 정리.pdf',
        url: '/sample/state-management.pdf',
        completed: false,
      },
    ],
  },
  {
    order: 3,
    title: 'Next.js App Router 심화',
    contents: [
      {
        id: 's3-c1',
        type: 'VIDEO',
        title: '3-1. Server Actions 실습',
        url: 'https://sample-videos.com/video321/mp4/720/big_buck_bunny_720p_1mb.mp4',
        completed: false,
      },
      {
        id: 's3-c2',
        type: 'QUIZ',
        title: '3-2. App Router 퀴즈',
        quiz: {
          question: 'React Server Component(RSC)에서 사용할 수 없는 훅은 무엇인가요?',
          options: [
            { id: 1, text: '없음 — 모든 훅 사용 가능하다.' },
            { id: 2, text: 'useState, useEffect 등 클라이언트 훅' },
            { id: 3, text: 'use() 훅만 사용 불가능하다.' },
            { id: 4, text: 'useContext만 사용 불가능하다.' },
          ],
          answerId: 2,
        },
        completed: false,
      },
    ],
  },
];

// 전체 콘텐츠 목록 (평탄화)
const ALL_CONTENTS = SAMPLE_SESSIONS.flatMap((s) => s.contents);
const TOTAL_COUNT = ALL_CONTENTS.length;
const COMPLETED_COUNT = ALL_CONTENTS.filter((c) => c.completed).length;

// ────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────

// 비디오 뷰어
function VideoViewer({ url, title }: { url: string; title: string }) {
  return (
    <div className="w-full">
      <video
        key={url}
        controls
        className="w-full rounded-xl bg-black aspect-video"
        aria-label={title}
      >
        <source src={url} type="video/mp4" />
        <p className="text-white text-sm p-4">
          브라우저가 video 태그를 지원하지 않습니다.
        </p>
      </video>
    </div>
  );
}

// PDF 뷰어 플레이스홀더
function PdfViewer({ title }: { title: string }) {
  return (
    <div className="w-full aspect-video bg-gray-100 rounded-xl border-2 border-dashed border-gray-300 flex flex-col items-center justify-center gap-3">
      <span className="text-5xl">📄</span>
      <p className="text-base font-semibold text-gray-600">PDF 뷰어 영역</p>
      <p className="text-sm text-gray-400">{title}</p>
    </div>
  );
}

// 퀴즈 뷰어
function QuizViewer({ quiz }: { quiz: NonNullable<Content['quiz']> }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const isCorrect = selected === quiz.answerId;

  const handleSubmit = () => {
    if (selected === null) return;
    setSubmitted(true);
  };

  const handleReset = () => {
    setSelected(null);
    setSubmitted(false);
  };

  return (
    <div className="w-full bg-white rounded-xl border border-gray-200 shadow-sm p-6 flex flex-col gap-5">
      {/* 질문 */}
      <div className="flex items-start gap-2">
        <span className="text-2xl">🧠</span>
        <p className="text-base font-semibold text-gray-900 leading-relaxed">
          {quiz.question}
        </p>
      </div>

      {/* 보기 */}
      <div className="flex flex-col gap-2">
        {quiz.options.map((opt) => {
          let optStyle =
            'border-2 border-gray-200 hover:border-indigo-300 hover:bg-indigo-50';
          if (submitted) {
            if (opt.id === quiz.answerId) {
              optStyle = 'border-2 border-green-500 bg-green-50';
            } else if (opt.id === selected) {
              optStyle = 'border-2 border-red-400 bg-red-50';
            } else {
              optStyle = 'border-2 border-gray-100 bg-gray-50 opacity-60';
            }
          } else if (opt.id === selected) {
            optStyle = 'border-2 border-indigo-500 bg-indigo-50';
          }

          return (
            <label
              key={opt.id}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg cursor-pointer transition-all ${optStyle}`}
            >
              <input
                type="radio"
                name="quiz-option"
                value={opt.id}
                checked={selected === opt.id}
                disabled={submitted}
                onChange={() => setSelected(opt.id)}
                className="w-4 h-4 accent-indigo-600"
              />
              <span className="text-sm font-medium text-gray-800">{opt.text}</span>
              {submitted && opt.id === quiz.answerId && (
                <span className="ml-auto text-green-600 font-bold text-sm">✓ 정답</span>
              )}
              {submitted && opt.id === selected && opt.id !== quiz.answerId && (
                <span className="ml-auto text-red-500 font-bold text-sm">✗ 오답</span>
              )}
            </label>
          );
        })}
      </div>

      {/* 결과 메시지 */}
      {submitted && (
        <div
          className={`rounded-lg px-4 py-3 text-sm font-semibold text-center ${
            isCorrect
              ? 'bg-green-50 text-green-700 border border-green-200'
              : 'bg-red-50 text-red-700 border border-red-200'
          }`}
        >
          {isCorrect
            ? '🎉 정답입니다! 훌륭해요.'
            : '😅 틀렸습니다. 다시 한번 풀어보세요.'}
        </div>
      )}

      {/* 버튼 */}
      <div className="flex gap-2 justify-end">
        {submitted ? (
          <button
            onClick={handleReset}
            className="px-5 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
          >
            다시 풀기
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={selected === null}
            className={`px-5 py-2 rounded-lg text-sm font-bold text-white transition-colors ${
              selected === null
                ? 'bg-indigo-300 cursor-not-allowed'
                : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            제출하기
          </button>
        )}
      </div>
    </div>
  );
}

// 타입 배지
function TypeBadge({ type }: { type: ContentType }) {
  const map: Record<ContentType, { label: string; cls: string }> = {
    VIDEO: { label: '영상', cls: 'bg-blue-100 text-blue-700' },
    PDF:   { label: 'PDF',  cls: 'bg-orange-100 text-orange-700' },
    QUIZ:  { label: '퀴즈', cls: 'bg-purple-100 text-purple-700' },
  };
  const { label, cls } = map[type];
  return (
    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${cls}`}>
      {label}
    </span>
  );
}

// ────────────────────────────────────────────────────────────
// Main Component
// ────────────────────────────────────────────────────────────

export default function LearnPage() {
  const { id } = useParams<{ id: string }>();

  const [currentContentId, setCurrentContentId] = useState<string>(
    SAMPLE_SESSIONS[0].contents[0].id
  );
  // 모바일 드롭다운 열림 여부
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const currentContent =
    ALL_CONTENTS.find((c) => c.id === currentContentId) ?? ALL_CONTENTS[0];

  const progressPct = Math.round((COMPLETED_COUNT / TOTAL_COUNT) * 100);

  // 사이드바에서 항목 선택
  const handleSelect = (contentId: string) => {
    setCurrentContentId(contentId);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* ── 상단 헤더 ── */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link
            href={`/courses/${id}`}
            className="text-sm text-indigo-700 font-medium hover:underline flex-none"
          >
            ← 과정 상세
          </Link>
          <span className="text-gray-300">|</span>
          <span className="text-sm font-semibold text-gray-800 truncate">
            {currentContent.title}
          </span>
        </div>

        {/* 진도율 프로그레스바 */}
        <div className="h-1.5 bg-gray-100 w-full">
          <div
            className="h-full bg-indigo-500 transition-all duration-500"
            style={{ width: `${progressPct}%` }}
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          />
        </div>
        <div className="max-w-7xl mx-auto px-4 py-1.5 flex items-center justify-between">
          <span className="text-xs text-gray-400">
            진도율{' '}
            <span className="font-semibold text-indigo-600">{progressPct}%</span>
            {' '}({COMPLETED_COUNT}/{TOTAL_COUNT} 완료)
          </span>
        </div>
      </header>

      {/* ── 모바일: 회차 드롭다운 ── */}
      <div className="md:hidden bg-white border-b border-gray-200 px-4 py-2 sticky top-[72px] z-10">
        <button
          onClick={() => setSidebarOpen((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl border border-gray-300 text-sm font-medium text-gray-700 bg-white"
        >
          <span className="truncate">{currentContent.title}</span>
          <svg
            className={`w-4 h-4 ml-2 flex-none transition-transform ${sidebarOpen ? 'rotate-180' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {/* 드롭다운 패널 */}
        {sidebarOpen && (
          <div className="mt-2 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden max-h-80 overflow-y-auto">
            {SAMPLE_SESSIONS.map((session) => (
              <div key={session.order}>
                <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
                  <span className="text-xs font-semibold text-gray-500">
                    {session.order}회차. {session.title}
                  </span>
                </div>
                {session.contents.map((content) => {
                  const isActive = content.id === currentContentId;
                  return (
                    <button
                      key={content.id}
                      onClick={() => handleSelect(content.id)}
                      className={`w-full text-left flex items-center gap-2 px-4 py-3 border-b border-gray-50 last:border-0 transition-colors ${
                        isActive ? 'bg-indigo-50' : 'hover:bg-gray-50'
                      }`}
                    >
                      <span className={`text-base ${content.completed ? 'text-indigo-500' : 'text-gray-300'}`}>
                        {content.completed ? '✅' : '⬜'}
                      </span>
                      <span className={`text-sm flex-1 ${isActive ? 'font-semibold text-indigo-700' : 'text-gray-700'}`}>
                        {content.title}
                      </span>
                      <TypeBadge type={content.type} />
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── 본문 레이아웃 (사이드바 + 콘텐츠) ── */}
      <div className="flex flex-1 max-w-7xl mx-auto w-full">
        {/* ── 데스크톱 사이드바 ── */}
        <aside className="hidden md:flex flex-col w-72 xl:w-80 flex-none bg-white border-r border-gray-200 min-h-screen sticky top-[88px] self-start max-h-[calc(100vh-88px)] overflow-y-auto">
          <div className="p-4 border-b border-gray-100">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">
              커리큘럼
            </p>
          </div>

          {SAMPLE_SESSIONS.map((session) => (
            <div key={session.order}>
              {/* 회차 헤더 */}
              <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
                <p className="text-xs font-bold text-gray-600">
                  {session.order}회차. {session.title}
                </p>
              </div>

              {/* 콘텐츠 목록 */}
              {session.contents.map((content) => {
                const isActive = content.id === currentContentId;
                return (
                  <button
                    key={content.id}
                    onClick={() => handleSelect(content.id)}
                    className={`w-full text-left flex items-start gap-3 px-4 py-3.5 border-b border-gray-50 last:border-0 transition-colors ${
                      isActive
                        ? 'bg-indigo-50 border-l-4 border-l-indigo-500'
                        : 'hover:bg-gray-50 border-l-4 border-l-transparent'
                    }`}
                  >
                    {/* 완료 아이콘 */}
                    <span className="text-base mt-0.5 flex-none">
                      {content.completed ? '✅' : '⬜'}
                    </span>

                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-xs leading-snug break-words ${
                          isActive
                            ? 'font-bold text-indigo-700'
                            : 'font-medium text-gray-700'
                        }`}
                      >
                        {content.title}
                      </p>
                      <div className="mt-1">
                        <TypeBadge type={content.type} />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        {/* ── 콘텐츠 영역 ── */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {/* 콘텐츠 제목 */}
          <div className="flex items-center gap-3 mb-5">
            <TypeBadge type={currentContent.type} />
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 leading-snug">
              {currentContent.title}
            </h2>
            {currentContent.completed && (
              <span className="text-xs font-bold text-indigo-600 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                완료
              </span>
            )}
          </div>

          {/* 타입별 콘텐츠 렌더링 */}
          {currentContent.type === 'VIDEO' && currentContent.url && (
            <VideoViewer url={currentContent.url} title={currentContent.title} />
          )}

          {currentContent.type === 'PDF' && (
            <PdfViewer title={currentContent.title} />
          )}

          {currentContent.type === 'QUIZ' && currentContent.quiz && (
            <QuizViewer quiz={currentContent.quiz} />
          )}

          {/* 이전 / 다음 네비게이션 */}
          <div className="flex items-center justify-between mt-8">
            {(() => {
              const idx = ALL_CONTENTS.findIndex((c) => c.id === currentContentId);
              const prev = ALL_CONTENTS[idx - 1];
              const next = ALL_CONTENTS[idx + 1];
              return (
                <>
                  <button
                    onClick={() => prev && handleSelect(prev.id)}
                    disabled={!prev}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      prev
                        ? 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                        : 'border border-gray-100 text-gray-300 cursor-not-allowed'
                    }`}
                  >
                    ← 이전
                  </button>

                  <span className="text-xs text-gray-400">
                    {ALL_CONTENTS.findIndex((c) => c.id === currentContentId) + 1} /{' '}
                    {TOTAL_COUNT}
                  </span>

                  <button
                    onClick={() => next && handleSelect(next.id)}
                    disabled={!next}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      next
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        : 'bg-indigo-200 text-white cursor-not-allowed'
                    }`}
                  >
                    다음 →
                  </button>
                </>
              );
            })()}
          </div>
        </main>
      </div>
    </div>
  );
}
