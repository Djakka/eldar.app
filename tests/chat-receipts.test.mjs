import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeChatMessages } from '../src/services/chatMedia.ts';

const message = (id, fields = {}) => ({
  id, client_id: `client-${id}`, text: `message ${id}`, is_mine: true,
  created_at: '2026-12-28T01:00:00Z', read_at: null, ...fields,
});

test('a late unread response cannot undo a read receipt', () => {
  const sent = message(4);
  const acknowledged = mergeChatMessages([sent], [], [4], '2026-12-28T01:01:00Z');
  const lateResponse = mergeChatMessages(acknowledged, [sent], []);
  assert.equal(lateResponse[0].read_at, '2026-12-28T01:01:00Z');
});

test('receipt-only polling marks outgoing messages without changing incoming messages', () => {
  const result = mergeChatMessages([message(4), message(5, { is_mine: false })], [], [4, 5], 'read-time');
  assert.equal(result.find(item => item.id === 4).read_at, 'read-time');
  assert.equal(result.find(item => item.id === 5).read_at, null);
});

test('overlapping pages and a send response keep each message once in newest-first order', () => {
  const result = mergeChatMessages([message(6), message(5)], [message(5), message(4), message(7)], []);
  assert.deepEqual(result.map(item => item.id), [7, 6, 5, 4]);
  assert.equal(result[0].read_at, null);
});
