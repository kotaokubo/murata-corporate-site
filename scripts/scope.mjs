// 変更したファイルを区分 A・B・C に分ける。設計書 15章「作業の区分」と CODEOWNERS に合わせる
// ファイル名だけの判定は保守的に扱う。混在ファイルの実際の差分は classifyChange で判定する。
const SENSITIVE = [
  'src/pages/privacy.astro',           // プライバシーポリシーの画面
  'src/pages/recruit/entry.astro',     // エントリーフォーム（応募者の個人情報、同意文）
  'src/content/pages/entry.yml',       // エントリーフォームの文言（個人情報の同意文、応募案内）
  'src/layouts/BaseLayout.astro',      // 全ページの head（アクセス解析、noindex、canonical、読み込むスクリプト）
];
// CSS と事務的な案内文だけの変更を区分 B として確認できるファイル。
export const MIXED_SCOPE_FILES = [
  'src/pages/privacy.astro',
  'src/pages/recruit/entry.astro',
  'src/content/pages/entry.yml',
];

export function classify(file) {
  if (SENSITIVE.includes(file)) return 'C';
  if (/^src\/content\/news\//.test(file)) return 'A';
  if (/^src\/content\/pages\//.test(file)) return 'A';
  if (/^src\/assets\/images\//.test(file)) return 'A';
  if (/^public\/images\//.test(file)) return 'A';
  if (/^src\/(pages|components|layouts|styles)\//.test(file)) return 'B';
  return 'C';
}
// 両方が既存の通常ファイルで、末尾の通常の <style> ブロックだけが違う場合。
// タグやテンプレートを追加する変更は CSS の範囲から外す。
function withoutStyles(source) {
  const match = /\n<style>\n([^<\u0000]*)\n<\/style>\n?$/.exec(source);
  if (!match || match.index + match[0].length !== source.length) return null;
  return source.slice(0, match.index);
}

// 同意文・項目名・送信処理から独立している履歴書添付案内の一行だけを比較する。
function withoutResumeNotice(source) {
  const pattern = /(^    resume:\n      label: [^\n]+\n      notice: )([^\n]+)(\n  privacy:)/gm;
  const matches = [...source.matchAll(pattern)];
  if (matches.length !== 1) return null;
  const value = matches[0][2];
  // YAML のプレーンスカラーだけを扱い、別キー、タグ、アンカー、改行の解釈を許さない。
  if (!/^[\p{L}\p{N}「（]/u.test(value) || /:[ \t]|[ \t]#|[\u0000-\u001f\u0085\u2028\u2029]|:$/.test(value)) return null;
  return source.replace(pattern, '$1<resume-notice>$3');
}

export function classifyChange(file, before, after) {
  if (!MIXED_SCOPE_FILES.includes(file)) return classify(file);
  if (typeof before !== 'string' || typeof after !== 'string') return 'C';
  const strip = file === 'src/content/pages/entry.yml' ? withoutResumeNotice : withoutStyles;
  const beforeRest = strip(before);
  const afterRest = strip(after);
  return beforeRest !== null && beforeRest === afterRest ? 'B' : 'C';
}

export const LABEL = { A: '区分 A（内容の更新）', B: '区分 B（見た目と構成）', C: '区分 C（大久保と、許可したデザイナーが変える）' };

// 区分 C を変えてよい人の GitHub のユーザー名。大久保と、区分 C を任せるデザイナーを書く。事務の方は書かない（区分 A と B まで）。この一覧の変更も区分 C なので、一覧に載っている人の PR で足す。guard.yml は main 側のこのファイルを使うので、PR の中で一覧を書き換えても、その PR の判定には効かない
export const C_ALLOWED = ['kotaokubo'];

// 区分 C を変えてよい人か。許可リストに載っているときだけ可
export function canChangeC(login) {
  if (!login) return false;
  return C_ALLOWED.includes(login);
}
