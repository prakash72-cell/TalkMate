import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canMatchUsers,
  canTransitionQueueStatus,
  formatDuration,
  generateAnonymousAlias,
  generateInviteCode,
  isAdultDob,
  isValidDocumentId,
  sanitizeMessageText,
  scanMessageSafety,
  type MatchCandidate,
} from './talkmateLogic';

const baseMan: MatchCandidate = {
  uid: 'user-man-1',
  privateGender: 'man',
  preferredGender: 'woman',
  preferredLanguages: ['English', 'Hinglish'],
  accountStatus: 'active',
  ageStatus: 'verified',
  availability: true,
  activeSessionId: null,
  blockedUids: [],
};

const baseWoman: MatchCandidate = {
  uid: 'user-woman-1',
  privateGender: 'woman',
  preferredGender: 'man',
  preferredLanguages: ['Hinglish', 'Hindi'],
  accountStatus: 'active',
  ageStatus: 'verified',
  availability: true,
  activeSessionId: null,
  blockedUids: [],
};

test('allows compatible verified adults with shared language', () => {
  const result = canMatchUsers(baseMan, baseWoman);
  assert.equal(result.compatible, true);
  assert.deepEqual(result.sharedLanguages, ['Hinglish']);
});

test('blocks self match, blocked users, suspended accounts, and unverified age', () => {
  assert.equal(canMatchUsers(baseMan, baseMan).compatible, false);
  assert.equal(
    canMatchUsers({ ...baseMan, blockedUids: [baseWoman.uid] }, baseWoman).compatible,
    false,
  );
  assert.equal(
    canMatchUsers({ ...baseMan, accountStatus: 'suspended' }, baseWoman).compatible,
    false,
  );
  assert.equal(
    canMatchUsers({ ...baseMan, ageStatus: 'self_declared_unverified' }, baseWoman).compatible,
    false,
  );
  assert.equal(
    canMatchUsers({ ...baseMan, activeSessionId: 'conv-1' }, baseWoman).compatible,
    false,
  );
});

test('enforces mutual gender preference and shared languages', () => {
  const sameGender = { ...baseWoman, privateGender: 'man' as const };
  assert.equal(canMatchUsers(baseMan, sameGender).compatible, false);

  const differentLang = { ...baseWoman, preferredLanguages: ['Tamil'] };
  assert.equal(canMatchUsers(baseMan, differentLang).compatible, false);
});

test('detects phone numbers, emails, external handles, scams, and spam', () => {
  assert.equal(scanMessageSafety('Hey, how was your evening?').riskLevel, 'low');
  assert.equal(scanMessageSafety('Call me on 9876543210').containsContactInfo, true);
  assert.equal(scanMessageSafety('Mail me at test@example.com').containsContactInfo, true);
  assert.equal(scanMessageSafety('Add me on WhatsApp: myhandle').containsContactInfo, true);
  assert.equal(scanMessageSafety('Please send otp now').riskLevel, 'high');
  assert.equal(scanMessageSafety('aaaaaaaaaaaaaaa').containsSpam, true);
});

test('validates adult DOB strictly against reference date', () => {
  const ref = new Date('2026-12-18T00:00:00Z');
  assert.equal(isAdultDob('2008-12-18', ref), true);
  assert.equal(isAdultDob('2008-12-19', ref), false);
  assert.equal(isAdultDob('2012-05-01', ref), false);
  assert.equal(isAdultDob('not-a-date', ref), false);
});

test('validates queue status transitions and IDs', () => {
  assert.equal(canTransitionQueueStatus('IDLE', 'SEARCHING'), true);
  assert.equal(canTransitionQueueStatus('SEARCHING', 'MATCH_FOUND'), true);
  assert.equal(canTransitionQueueStatus('IDLE', 'CONNECTED'), false);
  assert.equal(isValidDocumentId('conv_abc-123'), true);
  assert.equal(isValidDocumentId('bad/id with spaces'), false);
  assert.equal(generateAnonymousAlias(247), 'Stranger 347');
  assert.equal(generateInviteCode().length, 8);
  assert.equal(sanitizeMessageText('  hello  \r\nworld  '), 'hello  \nworld');
  assert.equal(formatDuration(125), '02:05');
});
