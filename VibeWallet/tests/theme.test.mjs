import test from 'node:test';
import assert from 'node:assert/strict';
import { theme } from '../src/core/theme.mjs';

test('uses the confirmed black primary action and 54px primary button', () => {
  assert.equal(theme.colors.action, '#000000');
  assert.equal(theme.layout.primaryButtonHeight, 54);
});
