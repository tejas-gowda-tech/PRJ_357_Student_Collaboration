const escapeHTML = require('../../client/src/js/escape-html');

const payloads = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<svg/onload=alert(1)>',
    '<iframe src="javascript:alert(1)"></iframe>',
    '" autofocus onfocus="alert(1)',
    "'><body onload=alert(1)>",
    '<a href="javascript:alert(1)">open</a>',
    '<math><mtext><img src=x onerror=alert(1)></math>',
    '<details open ontoggle=alert(1)>',
    '<object data="javascript:alert(1)"></object>'
];

describe('HTML escaping against user-supplied markup', () => {
    test.each(payloads)('escapes injection payload %s', payload => {
        const escaped = escapeHTML(payload);
        expect(escaped).not.toMatch(/[<>"']/);
        expect(escaped).toMatch(/&lt;|&quot;|&#39;/);
    });
});
