import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBonfireSprintInviteUrl,
  getSprintLocationLabel,
  parseSprintInviteFromLocation,
} from './sprintInvite';

test('buildBonfireSprintInviteUrl creates a direct bonfire invite link and round-trips via parser', () => {
  const url = buildBonfireSprintInviteUrl('https://october.app/', {
    location: 'bonfire',
    roomCode: 'maple-42',
    hostName: 'Hannah Brooks',
    durationMinutes: 25,
  });

  assert.equal(url, 'https://october.app/?sprint=bonfire&room=maple-42&host=Hannah+Brooks');

  const parsedUrl = new URL(url);
  const parsed = parseSprintInviteFromLocation(parsedUrl.search, parsedUrl.pathname);
  assert.deepEqual(parsed, {
    location: 'bonfire',
    roomCode: 'maple-42',
    hostName: 'Hannah Brooks',
    durationMinutes: 25,
  });
});

test('parseSprintInviteFromLocation supports clean /sprint/:roomCode paths and clamps duration', () => {
  const parsed = parseSprintInviteFromLocation('?host=Sam&mins=180', '/sprint/hearth-99');
  assert.deepEqual(parsed, {
    location: 'bonfire',
    roomCode: 'hearth-99',
    hostName: 'Sam',
    durationMinutes: 90,
  });

  const nonSprint = parseSprintInviteFromLocation('?autostart=1', '/');
  assert.equal(nonSprint, null);
});

test('buildBonfireSprintInviteUrl omits generic host names and returns proper location labels', () => {
  const url = buildBonfireSprintInviteUrl('http://localhost:3000', {
    location: 'library',
    roomCode: 'folio-88',
    hostName: 'Writer',
    durationMinutes: 45,
  });
  assert.equal(url, 'http://localhost:3000/?sprint=library&room=folio-88&mins=45');
  assert.equal(getSprintLocationLabel('bonfire'), 'October Bonfire Ring');
  assert.equal(getSprintLocationLabel('library'), 'Grand October Library');
});
