import { describe, expect, it } from 'vitest';
import { installModeFor } from './pwa';
import { buildVersion, precacheList, serviceWorkerSource } from './sw-source';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';

describe('installModeFor', () => {
  const base = { standalone: false, hasPrompt: false, userAgent: ANDROID, maxTouchPoints: 5 };

  it('says installed when running standalone, even with a prompt', () => {
    expect(installModeFor({ ...base, standalone: true, hasPrompt: true })).toBe('installed');
  });

  it('offers the button when the browser gave its prompt', () => {
    expect(installModeFor({ ...base, hasPrompt: true })).toBe('prompt');
  });

  it('shows manual steps on iPhone and iPad Safari only', () => {
    expect(installModeFor({ ...base, userAgent: IPHONE_SAFARI })).toBe('ios');
    expect(installModeFor({ ...base, userAgent: IPAD })).toBe('ios');
    expect(installModeFor({ ...base, userAgent: IPAD, maxTouchPoints: 0 })).toBe('none'); // a real Mac
    expect(installModeFor({ ...base, userAgent: IPHONE_CHROME })).toBe('none');
  });

  it('offers nothing without a prompt elsewhere', () => {
    expect(installModeFor(base)).toBe('none');
  });
});

describe('service worker source', () => {
  const files = [
    'index.html',
    'assets/index-abc.js',
    'assets/index-abc.css',
    'assets/music-x.mp3',
    'assets/index-abc.js.map',
    'sw.js',
    'icon.svg',
  ];

  it('precaches the app shell but not audio, source maps or itself', () => {
    expect(precacheList(files)).toEqual(['assets/index-abc.css', 'assets/index-abc.js', 'icon.svg', 'index.html']);
  });

  it('precaches only the Latin woff2 fonts', () => {
    const fonts = [
      'assets/fredoka-latin-400-normal-a.woff2',
      'assets/fredoka-latin-ext-400-normal-b.woff2',
      'assets/fredoka-latin-400-normal-c.woff',
      'assets/fredoka-hebrew-400-normal-d.woff2',
      'assets/baloo-2-devanagari-400-normal-e.woff2',
    ];
    expect(precacheList(fonts)).toEqual(['assets/fredoka-latin-400-normal-a.woff2', 'assets/fredoka-latin-ext-400-normal-b.woff2']);
  });

  it('changes the cache version when a file changes', () => {
    expect(buildVersion(['a.js'])).toBe(buildVersion(['a.js']));
    expect(buildVersion(['a.js'])).not.toBe(buildVersion(['b.js']));
  });

  it('embeds the list and the versioned cache name in valid JavaScript', () => {
    const source = serviceWorkerSource(files);
    expect(source).toContain('"assets/index-abc.js"');
    expect(source).not.toContain('music-x.mp3');
    expect(source).toContain(`dono-da-rua-${buildVersion(precacheList(files))}`);
    expect(() => new Function(source)).not.toThrow();
  });
});
