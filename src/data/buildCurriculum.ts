import { Subject, Chapter, Paper, TopicItem } from '../types';
import { nctb13SubjectMasterCatalog } from './kmAll13CurriculumCatalog';

const SUBJECT_META: Record<string, { color: string; iconName: string; compulsory: boolean }> = {
  ban: { color: '#059669', iconName: 'book-open', compulsory: true },
  eng: { color: '#2563eb', iconName: 'languages', compulsory: true },
  ict: { color: '#7c3aed', iconName: 'monitor', compulsory: true },
  phy: { color: '#0ea5e9', iconName: 'atom', compulsory: false },
  chem: { color: '#f97316', iconName: 'flask-conical', compulsory: false },
  bio: { color: '#16a34a', iconName: 'dna', compulsory: false },
  hmath: { color: '#8b5cf6', iconName: 'calculator', compulsory: false }
};

const makeTopics = (chapterId: string, concepts: string[], existing?: TopicItem[]): TopicItem[] => {
  if (existing?.length) return existing;
  return concepts.map((title, index) => ({
    id: `${chapterId}-t${index + 1}`,
    title,
    priorityCategory: index === 0 ? 'Essential Concept' : 'Important',
    estimatedMinutes: 35,
    status: 'not_started',
    isConfirmedCompleted: false
  }));
};

const banglaSection = (paperNumber: 1 | 2, chapterNumber: number): string | undefined => {
  if (paperNumber !== 1) return 'ব্যাকরণ ও নির্মিতি';
  if (chapterNumber <= 12 || chapterNumber === 27) return 'গদ্য';
  if (chapterNumber <= 24) return 'পদ্য';
  if (chapterNumber === 25) return 'সহপাঠ — উপন্যাস';
  if (chapterNumber === 26) return 'সহপাঠ — নাটক';
  return undefined;
};

/** Rebuilds the visible curriculum from the centralized 13-paper catalogue,
 * while retaining existing notes, topics, mastery and completion IDs.
 */
export const buildCurriculumFromCatalog = (savedSubjects: Subject[] = []): Subject[] => {
  const savedById = new Map(savedSubjects.map(subject => [subject.id, subject]));
  const grouped = new Map<string, { subject: Subject; papers: Paper[] }>();

  for (const item of nctb13SubjectMasterCatalog) {
    const savedSubject = savedById.get(item.subjectId);
    const meta = SUBJECT_META[item.subjectId] ?? { color: '#64748b', iconName: 'book-open', compulsory: false };
    const savedPaper = savedSubject?.papers.find(paper => paper.paperNumber === item.paperNumber);
    const chapters: Chapter[] = item.officialChapters.map(info => {
      const id = `${item.subjectId}-${item.paperNumber}-${info.chapterNumber}`;
      const savedCandidate = savedPaper?.chapters.find(chapter => chapter.id === id);
      const normalizeTitle = (value: string) => value.toLocaleLowerCase().replace(/[–—-]/g, ' ').replace(/\s+/g, ' ').trim();
      const savedChapter = savedCandidate && normalizeTitle(savedCandidate.title) === normalizeTitle(info.title)
        ? savedCandidate
        : undefined;
      const topics = makeTopics(id, info.coreConcepts, savedChapter?.topics);
      return {
        ...(savedChapter ?? {}),
        id,
        chapterNumber: info.chapterNumber,
        title: info.title,
        englishTitle: info.englishTitle,
        curriculumSection: banglaSection(item.paperNumber, info.chapterNumber),
        difficulty: savedChapter?.difficulty ?? (info.importance === 'Most Important (3-Star)' ? 'Hard' : 'Medium'),
        importance: info.importance === 'High Priority' ? 'Important' : info.importance,
        totalTopics: topics.length,
        topics,
        status: savedChapter?.status ?? 'not_started',
        cqSolvedCount: savedChapter?.cqSolvedCount ?? 0,
        mcqSolvedCount: savedChapter?.mcqSolvedCount ?? 0,
        masteryPercentage: savedChapter?.masteryPercentage ?? 0,
        overview: savedChapter?.overview ?? info.coreConcepts.join(' • ')
      };
    });

    const paper: Paper = {
      ...(savedPaper ?? {}),
      id: `${item.subjectId}-${item.paperNumber}`,
      paperNumber: item.paperNumber,
      title: item.paperTitle,
      englishTitle: item.paperTitle,
      chapters
    };

    const current = grouped.get(item.subjectId);
    if (current) current.papers.push(paper);
    else {
      grouped.set(item.subjectId, {
        subject: {
          ...(savedSubject ?? {}),
          id: item.subjectId,
          name: item.subjectName,
          englishName: item.englishSubjectName,
          code: item.code,
          isCompulsory: meta.compulsory,
          color: savedSubject?.color ?? meta.color,
          iconName: savedSubject?.iconName ?? meta.iconName,
          papers: []
        },
        papers: [paper]
      });
    }
  }

  return [...grouped.values()].map(({ subject, papers }) => ({
    ...subject,
    papers: papers.sort((a, b) => a.paperNumber - b.paperNumber),
    totalChapters: papers.reduce((sum, paper) => sum + paper.chapters.length, 0)
  }));
};
