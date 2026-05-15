import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ContentType } from '@prisma/client';
import { ContentService } from './content.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateContentDto } from './dto/create-content.dto';
import { ReorderContentsDto } from './dto/reorder-contents.dto';

describe('ContentService', () => {
  let service: ContentService;

  // PrismaService mock 객체
  const mockPrisma = {
    session: {
      findUnique: jest.fn(),
    },
    content: {
      create:     jest.fn(),
      findMany:   jest.fn(),
      findUnique: jest.fn(),
      update:     jest.fn(),
      delete:     jest.fn(),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ContentService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ContentService>(ContentService);

    // 각 테스트 전 mock 초기화
    jest.clearAllMocks();
  });

  // ──────────────────────────────────────────
  // 콘텐츠 추가
  // ──────────────────────────────────────────

  describe('addContent', () => {
    const sessionId = 'session-id-1';
    const dto: CreateContentDto = {
      type:      ContentType.VIDEO,
      url:       'https://cdn.example.com/video.mp4',
      sortOrder: 1,
    };

    it('콘텐츠 추가 성공', async () => {
      // Arrange
      const existingSession = { id: sessionId, title: '1회차' };
      const createdContent = {
        id:        'content-id-1',
        sessionId,
        type:      dto.type,
        url:       dto.url,
        sortOrder: dto.sortOrder,
      };
      mockPrisma.session.findUnique.mockResolvedValue(existingSession);
      mockPrisma.content.create.mockResolvedValue(createdContent);

      // Act
      const result = await service.addContent(sessionId, dto);

      // Assert
      expect(mockPrisma.session.findUnique).toHaveBeenCalledWith({
        where: { id: sessionId },
      });
      expect(mockPrisma.content.create).toHaveBeenCalledWith({
        data: {
          sessionId,
          type:      dto.type,
          url:       dto.url,
          sortOrder: dto.sortOrder,
        },
      });
      expect(result).toEqual(createdContent);
    });

    it('콘텐츠 추가 실패 - 없는 sessionId 시 NotFoundException', async () => {
      // Arrange
      mockPrisma.session.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.addContent(sessionId, dto)).rejects.toThrow(NotFoundException);
      await expect(service.addContent(sessionId, dto)).rejects.toThrow(
        new RegExp(sessionId),
      );
      expect(mockPrisma.content.create).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────
  // 회차별 콘텐츠 목록 조회
  // ──────────────────────────────────────────

  describe('getContentsBySession', () => {
    const sessionId = 'session-id-1';

    it('회차별 콘텐츠 목록 조회 - sortOrder 순', async () => {
      // Arrange
      const existingSession = { id: sessionId };
      const contents = [
        { id: 'content-id-1', sessionId, type: ContentType.VIDEO, sortOrder: 1 },
        { id: 'content-id-2', sessionId, type: ContentType.PDF,   sortOrder: 2 },
        { id: 'content-id-3', sessionId, type: ContentType.LINK,  sortOrder: 3 },
      ];
      mockPrisma.session.findUnique.mockResolvedValue(existingSession);
      mockPrisma.content.findMany.mockResolvedValue(contents);

      // Act
      const result = await service.getContentsBySession(sessionId);

      // Assert
      expect(mockPrisma.session.findUnique).toHaveBeenCalledWith({
        where: { id: sessionId },
      });
      expect(mockPrisma.content.findMany).toHaveBeenCalledWith({
        where:   { sessionId },
        orderBy: { sortOrder: 'asc' },
      });
      expect(result).toEqual(contents);
      expect(result[0].sortOrder).toBeLessThan(result[1].sortOrder);
      expect(result[1].sortOrder).toBeLessThan(result[2].sortOrder);
    });
  });

  // ──────────────────────────────────────────
  // 콘텐츠 순서 변경
  // ──────────────────────────────────────────

  describe('reorderContents', () => {
    const sessionId = 'session-id-1';

    it('콘텐츠 순서 변경 성공', async () => {
      // Arrange
      const existingSession = { id: sessionId };
      const existingContents = [
        { id: 'content-id-1' },
        { id: 'content-id-2' },
        { id: 'content-id-3' },
      ];
      const dto: ReorderContentsDto = {
        orderedIds: ['content-id-3', 'content-id-1', 'content-id-2'],
      };
      const reorderedContents = [
        { id: 'content-id-3', sortOrder: 1 },
        { id: 'content-id-1', sortOrder: 2 },
        { id: 'content-id-2', sortOrder: 3 },
      ];

      mockPrisma.session.findUnique.mockResolvedValue(existingSession);
      // 첫 번째 findMany: 기존 콘텐츠 ID 목록
      // 두 번째 findMany: 갱신 후 반환
      mockPrisma.content.findMany
        .mockResolvedValueOnce(existingContents)
        .mockResolvedValueOnce(reorderedContents);
      // $transaction mock: 각 update Promise를 실행하고 결과 배열 반환
      mockPrisma.$transaction.mockImplementation((promises: Promise<unknown>[]) =>
        Promise.all(promises),
      );
      mockPrisma.content.update.mockResolvedValue({});

      // Act
      const result = await service.reorderContents(sessionId, dto);

      // Assert
      expect(mockPrisma.session.findUnique).toHaveBeenCalledWith({
        where: { id: sessionId },
      });
      expect(mockPrisma.$transaction).toHaveBeenCalled();
      // 트랜잭션으로 3건 update 호출
      expect(mockPrisma.content.update).toHaveBeenCalledTimes(3);
      expect(mockPrisma.content.update).toHaveBeenCalledWith({
        where: { id: 'content-id-3' },
        data:  { sortOrder: 1 },
      });
      expect(mockPrisma.content.update).toHaveBeenCalledWith({
        where: { id: 'content-id-1' },
        data:  { sortOrder: 2 },
      });
      expect(mockPrisma.content.update).toHaveBeenCalledWith({
        where: { id: 'content-id-2' },
        data:  { sortOrder: 3 },
      });
      expect(result).toEqual(reorderedContents);
    });
  });

  // ──────────────────────────────────────────
  // 콘텐츠 삭제
  // ──────────────────────────────────────────

  describe('deleteContent', () => {
    const contentId = 'content-id-1';

    it('콘텐츠 삭제 성공', async () => {
      // Arrange
      const existingContent = { id: contentId, sessionId: 'session-id-1', type: ContentType.VIDEO };
      mockPrisma.content.findUnique.mockResolvedValue(existingContent);
      mockPrisma.content.delete.mockResolvedValue(existingContent);

      // Act
      const result = await service.deleteContent(contentId);

      // Assert
      expect(mockPrisma.content.findUnique).toHaveBeenCalledWith({
        where: { id: contentId },
      });
      expect(mockPrisma.content.delete).toHaveBeenCalledWith({
        where: { id: contentId },
      });
      expect(result).toEqual({ deleted: true, id: contentId });
    });

    it('콘텐츠 삭제 실패 - 없는 ID 시 NotFoundException', async () => {
      // Arrange
      mockPrisma.content.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.deleteContent(contentId)).rejects.toThrow(NotFoundException);
      await expect(service.deleteContent(contentId)).rejects.toThrow(
        new RegExp(contentId),
      );
      expect(mockPrisma.content.delete).not.toHaveBeenCalled();
    });
  });
});
