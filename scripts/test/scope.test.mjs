import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classify, classifyChange, canChangeC } from '../scope.mjs';

test('src/content/pages/entry.yml は区分 C', () => {
  assert.equal(classify('src/content/pages/entry.yml'), 'C');
});

test('src/content/pages/home.yml は区分 A', () => {
  assert.equal(classify('src/content/pages/home.yml'), 'A');
});

test('canChangeC: kotaokubo は true', () => {
  assert.equal(canChangeC('kotaokubo'), true);
});

test('canChangeC: someone は false', () => {
  assert.equal(canChangeC('someone'), false);
});

test('canChangeC: 空文字は false', () => {
  assert.equal(canChangeC(''), false);
});

test('canChangeC: undefined は false', () => {
  assert.equal(canChangeC(undefined), false);
});

const protectedPage = '<script>send();</script>\n<form>同意</form>\n<style>\n  .lead { font-size: 20px; }\n</style>\n';
const entryCopy = 'form:\n  fields:\n    resume:\n      label: 履歴書添付\n      notice: 履歴書を添付してください。\n  privacy:\n    body: 個人情報を保護します。\n';

test('保護対象ページの既存 CSS だけの変更は区分 B', () => {
  for (const file of ['src/pages/privacy.astro', 'src/pages/recruit/entry.astro']) {
    assert.equal(classifyChange(file, protectedPage, protectedPage.replace('20px', '16px')), 'B');
  }
});

test('保護対象ページの送信処理・同意文・style 外の変更は区分 C', () => {
  const file = 'src/pages/recruit/entry.astro';
  for (const modified of [
    protectedPage.replace('send()', 'submit()'),
    protectedPage.replace('同意', '変更'),
    protectedPage.replace('<style>', '<style is:global>'),
    protectedPage.replace('</style>', '</style><script>send()</script>'),
    protectedPage.replace('20px', '16px') + '<script>send()</script>\n',
  ]) {
    assert.equal(classifyChange(file, protectedPage, modified), 'C');
  }
  assert.equal(classifyChange(file, null, protectedPage), 'C');
  assert.equal(classifyChange(file, protectedPage, null), 'C');
});

test('履歴書添付案内の一行だけの変更は区分 B', () => {
  assert.equal(classifyChange('src/content/pages/entry.yml', entryCopy,
    entryCopy.replace('履歴書を添付してください。', 'メール画面で履歴書を添付してください。')), 'B');
});

test('個人情報同意文や YAML 構造の変更は区分 C', () => {
  const file = 'src/content/pages/entry.yml';
  for (const modified of [
    entryCopy.replace('個人情報を保護します。', '変更'),
    entryCopy.replace('履歴書添付', '別の項目'),
    entryCopy.replace('履歴書を添付してください。', '案内: 変更'),
    entryCopy.replace('履歴書を添付してください。', '&anchor 変更'),
    entryCopy.replace('履歴書を添付してください。', '案内\n      label: 別の項目'),
  ]) {
    assert.equal(classifyChange(file, entryCopy, modified), 'C');
  }
});
