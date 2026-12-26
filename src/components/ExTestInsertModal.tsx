import {Check, FileQuestion, Sparkles, X} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {ProjectFileRecord} from '../storage/types';

type ExTestQuestionKind = 'choice' | 'choiceTF' | 'shortans' | 'essay';
type ChoiceColumnLayout = 'auto' | 'motcot' | 'haicot' | 'boncot';

interface ExTestInsertModalProps {
  open: boolean;
  files: ProjectFileRecord[];
  onClose: () => void;
  onInsertLatex: (latex: string) => void;
  onInsertSnippet: (template: string) => void;
}

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.pdf']);

const BLANK_SNIPPETS: Record<ExTestQuestionKind, string> = {
  choice:
    '\\begin{ex}\n  ${1:Nội dung câu hỏi trắc nghiệm...}\n  \\choice\n  {\\True ${2:Đáp án A}}\n  {${3:Đáp án B}}\n  {${4:Đáp án C}}\n  {${5:Đáp án D}}\n  \\loigiai{\n    ${6:Lời giải chi tiết...}\n  }\n\\end{ex}\n${}',
  choiceTF:
    '\\begin{ex}\n  ${1:Nội dung câu hỏi Đúng/Sai...}\n  \\choiceTF\n  {\\True ${2:Mệnh đề a}}\n  {${3:Mệnh đề b}}\n  {\\True ${4:Mệnh đề c}}\n  {${5:Mệnh đề d}}\n  \\loigiai{\n    ${6:Lời giải chi tiết...}\n  }\n\\end{ex}\n${}',
  shortans:
    '\\begin{ex}\n  ${1:Nội dung câu hỏi trả lời ngắn...}\n  \\shortans{${2:12,5}}\n  \\loigiai{\n    ${3:Lời giải chi tiết...}\n  }\n\\end{ex}\n${}',
  essay:
    '\\begin{bt}\n  ${1:Nội dung bài tập tự luận...}\n  \\loigiai{\n    ${2:Hướng dẫn giải...}\n  }\n\\end{bt}\n${}',
};

export function ExTestInsertModal({
  open,
  files,
  onClose,
  onInsertLatex,
  onInsertSnippet,
}: ExTestInsertModalProps) {
  const [kind, setKind] = useState<ExTestQuestionKind>('choice');
  const [stem, setStem] = useState<string>('');
  const [options, setOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [correctChoiceIdx, setCorrectChoiceIdx] = useState<number>(0);
  const [columnLayout, setColumnLayout] = useState<ChoiceColumnLayout>('auto');
  const [tfFlags, setTfFlags] = useState<[boolean, boolean, boolean, boolean]>([
    true,
    false,
    true,
    false,
  ]);
  const [shortAnswer, setShortAnswer] = useState<string>('12,5');
  const [essayEnv, setEssayEnv] = useState<'bt' | 'vd'>('bt');
  const [essayDotLines, setEssayDotLines] = useState<number>(0);
  const [includeSolution, setIncludeSolution] = useState<boolean>(true);
  const [solution, setSolution] = useState<string>('');
  const [sideImagePath, setSideImagePath] = useState<string>('');

  const projectImages = useMemo(
    () =>
      files.filter((f) => {
        if (f.kind !== 'file') return false;
        const dot = f.path.lastIndexOf('.');
        return dot !== -1 && IMAGE_EXTS.has(f.path.slice(dot).toLowerCase());
      }),
    [files]
  );

  const previewLatex = useMemo(() => {
    const cleanStem =
      stem.trim() ||
      (kind === 'choice'
        ? 'Nội dung câu hỏi trắc nghiệm nhiều phương án lựa chọn...'
        : kind === 'choiceTF'
        ? 'Nội dung dẫn cho câu hỏi trắc nghiệm Đúng/Sai...'
        : kind === 'shortans'
        ? 'Nội dung câu hỏi trả lời ngắn...'
        : 'Nội dung bài tập tự luận...');

    const stemBlock = sideImagePath
      ? [
          '  \\immini{',
          `    ${cleanStem}`,
          '  }{',
          `    \\includegraphics[width=0.95\\linewidth]{${sideImagePath}}`,
          '  }',
        ].join('\n')
      : `  ${cleanStem}`;

    const solLines = includeSolution
      ? ['  \\loigiai{', `    ${solution.trim() || 'Lời giải chi tiết...'}`, '  }']
      : [];

    if (kind === 'choice') {
      const choiceCmd =
        columnLayout === 'auto' ? '\\choice' : `\\choice[${columnLayout === 'motcot' ? '1' : columnLayout === 'haicot' ? '2' : '4'}]`;
      const labels = ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'];
      const optLines = options.map((opt, idx) => {
        const text = opt.trim() || labels[idx];
        return idx === correctChoiceIdx ? `  {\\True ${text}}` : `  {${text}}`;
      });
      return ['\\begin{ex}', stemBlock, `  ${choiceCmd}`, ...optLines, ...solLines, '\\end{ex}\n'].join('\n');
    }

    if (kind === 'choiceTF') {
      const labels = ['Mệnh đề a', 'Mệnh đề b', 'Mệnh đề c', 'Mệnh đề d'];
      const optLines = options.map((opt, idx) => {
        const text = opt.trim() || labels[idx];
        return tfFlags[idx] ? `  {\\True ${text}}` : `  {${text}}`;
      });
      return ['\\begin{ex}', stemBlock, '  \\choiceTF', ...optLines, ...solLines, '\\end{ex}\n'].join('\n');
    }

    if (kind === 'shortans') {
      return [
        '\\begin{ex}',
        stemBlock,
        `  \\shortans{${shortAnswer.trim() || '0'}}`,
        ...solLines,
        '\\end{ex}\n',
      ].join('\n');
    }

    const dotLines = essayDotLines > 0 ? [`  \\ndhdong{${essayDotLines}}`] : [];
    return [
      `\\begin{${essayEnv}}`,
      stemBlock,
      ...dotLines,
      ...solLines,
      `\\end{${essayEnv}}\n`,
    ].join('\n');
  }, [
    kind,
    stem,
    options,
    correctChoiceIdx,
    columnLayout,
    tfFlags,
    shortAnswer,
    essayEnv,
    essayDotLines,
    includeSolution,
    solution,
    sideImagePath,
  ]);

  if (!open) return null;

  const updateOption = (idx: number, val: string) => {
    setOptions((prev) => {
      const next: [string, string, string, string] = [...prev];
      next[idx] = val;
      return next;
    });
  };

  const toggleTf = (idx: number) => {
    setTfFlags((prev) => {
      const next: [boolean, boolean, boolean, boolean] = [...prev];
      next[idx] = !next[idx];
      return next;
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Tạo nhanh câu hỏi ex_test"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
        {/* Đầu hộp thoại */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <FileQuestion className="h-4 w-4 text-[#4168e1] dark:text-blue-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Tạo nhanh câu hỏi chuẩn ex_test
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Hỗ trợ đủ 4 dạng đề thi THPT: Nhiều lựa chọn, Đúng/Sai, Trả lời ngắn và Tự luận / Ví dụ.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nội dung chính */}
        <div className="min-h-0 flex-1 space-y-4 overflow-auto p-5 text-xs">
          {/* Chọn loại câu hỏi */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="grid flex-1 grid-cols-2 gap-1.5 sm:grid-cols-4">
              {(
                [
                  {id: 'choice', label: 'Trắc nghiệm 4 chọn'},
                  {id: 'choiceTF', label: 'Đúng / Sai (4 ý)'},
                  {id: 'shortans', label: 'Trả lời ngắn'},
                  {id: 'essay', label: 'Tự luận / Ví dụ'},
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setKind(t.id)}
                  className={`h-8 rounded-md border px-2 text-xs font-medium transition-colors ${
                    kind === t.id
                      ? 'border-[#4168e1] bg-[#4168e1] text-white'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                onInsertSnippet(BLANK_SNIPPETS[kind]);
                onClose();
              }}
              title="Chèn ngay khung trống có các điểm dừng để gõ trực tiếp và nhấn Tab nhảy từng ô"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#4168e1]/40 bg-[#4168e1]/8 px-3 text-[11px] font-medium text-[#4168e1] whitespace-nowrap transition-colors hover:bg-[#4168e1]/15 dark:border-blue-500/40 dark:bg-[#4168e1]/15 dark:text-blue-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Chèn khung trống (Tab nhảy ô)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Cột nhập nội dung */}
            <div className="space-y-3 lg:col-span-7">
              <div className="space-y-1">
                <label className="block font-semibold text-zinc-800 dark:text-zinc-200">
                  Nội dung câu hỏi (hỗ trợ công thức $...$)
                </label>
                <textarea
                  rows={3}
                  value={stem}
                  onChange={(e) => setStem(e.target.value)}
                  placeholder="Ví dụ: Một vật dao động điều hoà với phương trình $x = 4\cos(2\pi t)\ (\text{cm})$. Chu kì dao động của vật là"
                  className="w-full rounded-md border border-zinc-300 bg-white p-2.5 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              {/* Kèm ảnh bên phải bằng \immini nếu dự án có ảnh */}
              {projectImages.length > 0 && (
                <div className="flex items-center gap-2">
                  <label className="shrink-0 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    Hình bên phải (\immini):
                  </label>
                  <select
                    value={sideImagePath}
                    onChange={(e) => setSideImagePath(e.target.value)}
                    className="h-7 flex-1 rounded border border-zinc-300 bg-white px-2 font-mono text-[11px] text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <option value="">Không kèm hình</option>
                    {projectImages.map((img) => (
                      <option key={img.path} value={img.path}>
                        {img.path}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Nhập 4 phương án trắc nghiệm */}
              {kind === 'choice' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                      4 phương án (chọn 1 đáp án đúng)
                    </span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          {id: 'auto', label: 'Tự xếp'},
                          {id: 'motcot', label: '1 cột'},
                          {id: 'haicot', label: '2 cột'},
                          {id: 'boncot', label: '4 cột'},
                        ] as const
                      ).map((lay) => (
                        <button
                          key={lay.id}
                          type="button"
                          onClick={() => setColumnLayout(lay.id)}
                          className={`h-6 rounded border px-2 text-[10px] font-medium ${
                            columnLayout === lay.id
                              ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:text-blue-300'
                              : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {lay.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {(['A', 'B', 'C', 'D'] as const).map((letter, idx) => {
                    const isTrue = correctChoiceIdx === idx;
                    return (
                      <div key={letter} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setCorrectChoiceIdx(idx)}
                          title={`Chọn ${letter} là đáp án đúng (\\True)`}
                          className={`flex h-8 w-10 shrink-0 items-center justify-center gap-1 rounded-md border font-semibold transition-colors ${
                            isTrue
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {isTrue && <Check className="h-3 w-3" />}
                          <span>{letter}</span>
                        </button>
                        <input
                          type="text"
                          value={options[idx]}
                          onChange={(e) => updateOption(idx, e.target.value)}
                          placeholder={`Nội dung phương án ${letter}`}
                          className="h-8 flex-1 rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Nhập 4 mệnh đề Đúng / Sai */}
              {kind === 'choiceTF' && (
                <div className="space-y-2">
                  <span className="block font-semibold text-zinc-800 dark:text-zinc-200">
                    4 mệnh đề a, b, c, d (bấm nút Đúng/Sai để đổi trạng thái \True)
                  </span>
                  {(['a', 'b', 'c', 'd'] as const).map((letter, idx) => {
                    const isTrue = tfFlags[idx];
                    return (
                      <div key={letter} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleTf(idx)}
                          className={`h-8 w-16 shrink-0 rounded-md border text-[11px] font-semibold transition-colors ${
                            isTrue
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-zinc-300 bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                          }`}
                        >
                          {letter}) {isTrue ? 'Đúng' : 'Sai'}
                        </button>
                        <input
                          type="text"
                          value={options[idx]}
                          onChange={(e) => updateOption(idx, e.target.value)}
                          placeholder={`Nội dung mệnh đề ${letter})`}
                          className="h-8 flex-1 rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Nhập đáp án trả lời ngắn */}
              {kind === 'shortans' && (
                <div className="space-y-1">
                  <label className="block font-semibold text-zinc-800 dark:text-zinc-200">
                    Đáp số (\shortans)
                  </label>
                  <input
                    type="text"
                    value={shortAnswer}
                    onChange={(e) => setShortAnswer(e.target.value)}
                    placeholder="Ví dụ: 12,5 hoặc -4,2"
                    className="h-8 w-48 rounded-md border border-zinc-300 bg-white px-2.5 font-mono text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              )}

              {/* Tự luận / Ví dụ */}
              {kind === 'essay' && (
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">Môi trường:</span>
                    {(['bt', 'vd'] as const).map((env) => (
                      <button
                        key={env}
                        type="button"
                        onClick={() => setEssayEnv(env)}
                        className={`h-7 rounded border px-2.5 text-[11px] font-medium ${
                          essayEnv === env
                            ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:text-blue-300'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {env === 'bt' ? 'Bài tập (bt)' : 'Ví dụ (vd)'}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-zinc-600 dark:text-zinc-400">Dòng chấm:</span>
                    {[0, 3, 5, 8].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setEssayDotLines(n)}
                        className={`h-7 rounded border px-2 font-mono text-[11px] ${
                          essayDotLines === n
                            ? 'border-[#4168e1] bg-[#4168e1]/10 text-[#4168e1] dark:text-blue-300'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {n === 0 ? 'Không' : n}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Lời giải */}
              <div className="space-y-1.5 pt-1">
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-zinc-800 dark:text-zinc-200">
                  <input
                    type="checkbox"
                    checked={includeSolution}
                    onChange={(e) => setIncludeSolution(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#4168e1]"
                  />
                  <span>Kèm khối lời giải (\loigiai)</span>
                </label>
                {includeSolution && (
                  <textarea
                    rows={2}
                    value={solution}
                    onChange={(e) => setSolution(e.target.value)}
                    placeholder="Nhập lời giải chi tiết (sẽ ẩn khi để [dethi] và hiện khi chuyển sang [loigiai])"
                    className="w-full rounded-md border border-zinc-300 bg-white p-2 text-xs text-zinc-900 focus:border-[#4168e1] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                )}
              </div>
            </div>

            {/* Cột xem trước mã LaTeX */}
            <div className="flex flex-col space-y-1.5 lg:col-span-5">
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                Xem trước mã LaTeX
              </span>
              <pre className="min-h-[260px] flex-1 overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                {previewLatex}
              </pre>
            </div>
          </div>
        </div>

        {/* Chân hộp thoại */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-md border border-zinc-200 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Huỷ
          </button>
          <button
            type="button"
            onClick={() => {
              onInsertLatex(previewLatex);
              onClose();
            }}
            className="h-8 rounded-md bg-[#4168e1] px-4 text-xs font-medium text-white hover:bg-[#3557c4]"
          >
            Chèn câu hỏi vào mã
          </button>
        </div>
      </div>
    </div>
  );
}
