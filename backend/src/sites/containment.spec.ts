import { containHtml } from './containment.js';
import { pageText, pageTitle, snippet } from './page-text.js';

describe('containHtml', () => {
  it('strips scripts and their contents', () => {
    const out = containHtml('<p>hi</p><script>parent.document.body.remove()</script>');
    expect(out).toBe('<p>hi</p>');
  });

  it('strips event handlers and javascript: urls', () => {
    const out = containHtml(
      '<p onclick="alert(1)" onmouseover="x()">a</p><a href="javascript:alert(1)">b</a>',
    );
    expect(out).not.toMatch(/on\w+=/i);
    expect(out).not.toMatch(/javascript:/i);
  });

  it('drops anything that can navigate, load or submit on its own', () => {
    const out = containHtml(`
      <meta http-equiv="refresh" content="0;url=https://evil.example">
      <base href="https://evil.example/">
      <link rel="stylesheet" href="https://evil.example/x.css">
      <iframe src="https://evil.example"></iframe>
      <object data="x"></object><embed src="x">
      <form action="https://evil.example"><input name="password"><button>go</button></form>
      <img src="https://evil.example/pixel.gif">
    `);
    for (const tag of ['meta', 'base', 'link', 'iframe', 'object', 'embed', 'form', 'input', 'img']) {
      expect(out).not.toMatch(new RegExp(`<${tag}\\b`, 'i'));
    }
    expect(out).not.toContain('evil.example');
  });

  it('keeps the author CSS', () => {
    const out = containHtml('<style>body{background:#fde}</style><p style="color:red">x</p>');
    expect(out).toContain('<style>body{background:#fde}</style>');
    expect(out).toContain('style="color:red"');
  });

  it('turns links into inert anchors the bridge can read', () => {
    expect(containHtml('<a href="kelp-forest.zz" class="x">kelp</a>')).toBe(
      '<a class="x" href="#" data-sw-href="kelp-forest.zz">kelp</a>',
    );
    // fragment links are handed to the bridge as well, it scrolls without
    // creating a history entry inside the frame
    expect(containHtml('<a href="#top">up</a>')).toBe('<a href="#" data-sw-href="#top">up</a>');
  });

  it('does not let the title leak into the body', () => {
    expect(containHtml('<head><title>T</title></head><body><p>b</p></body>')).toBe('<p>b</p>');
  });
});

describe('page text', () => {
  it('flattens to readable words only', () => {
    const t = pageText('<style>.a{color:red}</style><h1>Rock&nbsp;pools</h1><p>Low <b>tide</b> &amp; anemones</p>');
    expect(t).toBe('Rock pools Low tide & anemones');
  });

  it('takes the title from <title>, then <h1>', () => {
    expect(pageTitle('<title>Tide &amp; Time</title><h1>x</h1>')).toBe('Tide & Time');
    expect(pageTitle('<h1>Only <em>this</em></h1>')).toBe('Only this');
    expect(pageTitle('<p>none</p>')).toBeNull();
  });

  it('cuts a snippet around the match', () => {
    const text = 'a '.repeat(200) + 'the anemones close when the tide goes out ' + 'b '.repeat(200);
    const s = snippet(text, ['anemone']);
    expect(s).toContain('anemones close');
    expect(s.startsWith('…')).toBe(true);
    expect(s.endsWith('…')).toBe(true);
  });
});
