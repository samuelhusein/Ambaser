const test = require('node:test');
const assert = require('node:assert/strict');
const { isImageUpload, isMdmEnrolled } = require('../dist/shared/uploads');

test('an MDM-enrolled Mac is read as managed', () => {
  assert.equal(isMdmEnrolled('Enrolled via DEP: No\nMDM enrollment: Yes (User Approved)\nMDM server: https://example.com'), true);
  assert.equal(isMdmEnrolled('Enrolled via DEP: Yes\nMDM enrollment: Yes'), true);
  assert.equal(isMdmEnrolled('Enrolled via DEP: No\nMDM enrollment: No'), false);
  assert.equal(isMdmEnrolled(''), false);
});

test('only pictures pass, by type or else by name', () => {
  assert.equal(isImageUpload('Screenshot.png', 'image/png'), true);
  assert.equal(isImageUpload('image.png', 'image/png'), true); // a pasted screenshot
  assert.equal(isImageUpload('IMG_0001.HEIC', ''), true);
  assert.equal(isImageUpload('report.pdf', 'application/pdf'), false);
  assert.equal(isImageUpload('data.xlsx', ''), false);
  assert.equal(isImageUpload('folder', ''), false);
  assert.equal(isImageUpload('logo.svg', 'image/svg+xml'), false);
  assert.equal(isImageUpload('fake.png', 'application/pdf'), false); // the type wins over the name
});
