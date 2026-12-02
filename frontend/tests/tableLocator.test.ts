import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseTableLocator, tableLink} from '../src/lib/tableLocator.ts';
const locator = {branch:'q1',code:'tqr1.01M7YBSN6169K72YEWQ47PVGA3.'+'a'.repeat(64)};
test('table links round trip on Web and preserve legacy Flutter fragment links', () => {
 assert.deepEqual(parseTableLocator(tableLink('https://web.example.test',locator,true)),locator);
 assert.deepEqual(parseTableLocator('https://web.example.test/#/table?'+new URLSearchParams({branch:'q1',session:locator.code})),locator);
});
test('participant secrets and malformed or script QR content are never accepted as table locators', () => {
 for (const value of ['javascript:alert(1)','https://test/table?branch=q1&session=pa1.'+'a'.repeat(64),'https://test/?branch=q1&session=bad']) assert.equal(parseTableLocator(value),null);
 assert.throws(()=>tableLink('http://web.example.test',locator,true));
});
