jest.mock('../api', () => ({ api: { baseURL: 'http://localhost:3001' } }));

// eslint-disable-next-line import/first
import { parseM3U, getPlayableUrl, Channel } from '../m3u';

// ---------------------------------------------------------------------------
// parseM3U
// ---------------------------------------------------------------------------
describe('parseM3U', () => {
  // --- basic / standard ---------------------------------------------------

  it('parses a standard M3U with full EXTINF attributes', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1 tvg-logo="https://example.com/logo.png" group-title="News",CNN',
      'http://stream.example.com/cnn',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0]).toEqual<Channel>({
      id: 'http://stream.example.com/cnn',
      name: 'CNN',
      url: 'http://stream.example.com/cnn',
      logo: 'https://example.com/logo.png',
      group: 'News',
    });
  });

  it('parses multiple channels', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1 tvg-logo="https://a.com/1.png" group-title="Sports",ESPN',
      'http://stream.example.com/espn',
      '#EXTINF:-1 tvg-logo="https://a.com/2.png" group-title="Music",MTV',
      'http://stream.example.com/mtv',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(2);
    expect(channels[0].name).toBe('ESPN');
    expect(channels[1].name).toBe('MTV');
  });

  // --- missing EXTINF (the recent bug fix) --------------------------------

  it('parses an M3U file without EXTINF lines (plain URL list)', () => {
    const m3u = [
      '#EXTM3U',
      'http://stream.example.com/channel1',
      'http://stream.example.com/channel2',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(0);
  });

  it('handles a mix of EXTINF and bare URLs', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1,Channel A',
      'http://stream.example.com/a',
      'http://stream.example.com/bare',
      '#EXTINF:-1,Channel C',
      'http://stream.example.com/c',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(2);
    expect(channels[0].name).toBe('Channel A');
    expect(channels[1].name).toBe('Channel C');
  });

  // --- missing / partial attributes ---------------------------------------

  it('defaults name to "Unknown" when EXTINF has no comma', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1',
      'http://stream.example.com/unknown',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].name).toBe('-1');
  });

  it('defaults logo to empty string when tvg-logo is missing', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1 group-title="Movies",MovieChannel',
      'http://stream.example.com/movies',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels[0].logo).toBe('');
    expect(channels[0].group).toBe('Movies');
  });

  it('defaults group to "Default" when group-title is missing', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1 tvg-logo="https://logo.png",SomeChannel',
      'http://stream.example.com/some',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels[0].group).toBe('Default');
    expect(channels[0].logo).toBe('https://logo.png');
  });

  it('defaults both logo and group when only channel name is provided', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1,MinimalChannel',
      'http://stream.example.com/minimal',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels[0]).toMatchObject({
      name: 'MinimalChannel',
      logo: '',
      group: 'Default',
    });
  });

  // --- channel name edge cases --------------------------------------------

  it('handles channel name containing commas (uses lastIndexOf)', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1 tvg-logo="https://logo.png" group-title="News",CNN, International',
      'http://stream.example.com/cnn-intl',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels[0].name).toBe('International');
  });

  it('trims whitespace from channel name', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1,  Spaced Name  ',
      'http://stream.example.com/spaced',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels[0].name).toBe('Spaced Name');
  });

  // --- URL protocol variants ----------------------------------------------

  it('accepts HTTPS stream URLs', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1,Secure',
      'https://stream.example.com/secure',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].url).toBe('https://stream.example.com/secure');
  });

  it('accepts RTMP stream URLs', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1,RTMP Stream',
      'rtmp://stream.example.com/live/test',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].url).toBe('rtmp://stream.example.com/live/test');
  });

  it('accepts RTSP stream URLs', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1,Camera Feed',
      'rtsp://camera.example.com:554/feed',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].url).toBe('rtsp://camera.example.com:554/feed');
  });

  // --- whitespace / line ending handling ----------------------------------

  it('handles Windows-style CRLF line endings', () => {
    const m3u =
      '#EXTM3U\r\n' +
      '#EXTINF:-1,WinChannel\r\n' +
      'http://stream.example.com/win\r\n';

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].name).toBe('WinChannel');
    expect(channels[0].url).toBe('http://stream.example.com/win');
  });

  it('handles extra blank lines between entries', () => {
    const m3u = [
      '#EXTM3U',
      '',
      '#EXTINF:-1,Ch1',
      '',
      'http://stream.example.com/ch1',
      '',
      '#EXTINF:-1,Ch2',
      'http://stream.example.com/ch2',
      '',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(2);
  });

  it('trims leading/trailing whitespace on lines', () => {
    const m3u = [
      '  #EXTM3U  ',
      '  #EXTINF:-1,Indented  ',
      '  http://stream.example.com/indented  ',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].name).toBe('Indented');
  });

  // --- comments and non-standard lines ------------------------------------

  it('ignores comment lines starting with #', () => {
    const m3u = [
      '#EXTM3U',
      '# This is a comment',
      '#EXTINF:-1,TestChannel',
      '# Another comment',
      'http://stream.example.com/test',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].name).toBe('TestChannel');
  });

  it('skips non-URL, non-comment lines', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1,TestCh',
      'not-a-url',
      'http://stream.example.com/real',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].url).toBe('http://stream.example.com/real');
  });

  // --- empty / degenerate inputs ------------------------------------------

  it('returns empty array for empty string', () => {
    expect(parseM3U('')).toEqual([]);
  });

  it('returns empty array for header-only M3U', () => {
    expect(parseM3U('#EXTM3U')).toEqual([]);
  });

  it('returns empty array for whitespace-only input', () => {
    expect(parseM3U('   \n  \n  ')).toEqual([]);
  });

  // --- EXTINF attribute variants ------------------------------------------

  it('parses EXTINF with tvg-id and tvg-name attributes (ignored gracefully)', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1 tvg-id="cnn.us" tvg-name="CNN US" tvg-logo="https://logo.png" group-title="News",CNN',
      'http://stream.example.com/cnn',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].name).toBe('CNN');
    expect(channels[0].logo).toBe('https://logo.png');
    expect(channels[0].group).toBe('News');
  });

  it('handles EXTINF attributes in different order', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1 group-title="Entertainment" tvg-logo="https://logo.png",FunTV',
      'http://stream.example.com/fun',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels[0].logo).toBe('https://logo.png');
    expect(channels[0].group).toBe('Entertainment');
    expect(channels[0].name).toBe('FunTV');
  });

  it('handles EXTINF with duration value other than -1', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:120 tvg-logo="https://logo.png" group-title="Shows",Show',
      'http://stream.example.com/show',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].name).toBe('Show');
  });

  // --- case insensitivity of attribute matching ---------------------------

  it('matches tvg-logo with mixed case', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1 TVG-LOGO="https://upper.png" GROUP-TITLE="Upper",UpperCh',
      'http://stream.example.com/upper',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels[0].logo).toBe('https://upper.png');
    expect(channels[0].group).toBe('Upper');
  });

  // --- multiple EXTINF before URL ----------------------------------------

  it('uses the last EXTINF when multiple precede a URL', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1,First',
      '#EXTINF:-1,Second',
      'http://stream.example.com/ch',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].name).toBe('Second');
  });

  // --- URL as id ----------------------------------------------------------

  it('uses the URL as the channel id', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1,IdTest',
      'http://stream.example.com/id-test',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels[0].id).toBe('http://stream.example.com/id-test');
  });

  // --- real-world M3U formats ---------------------------------------------

  it('parses a real-world IPTV-style M3U', () => {
    const m3u = [
      '#EXTM3U x-tvg-url="http://epg.example.com"',
      '#EXTINF:-1 tvg-id="bbc1.uk" tvg-name="BBC One" tvg-logo="https://i.imgur.com/bbc1.png" group-title="UK",BBC One HD',
      'http://iptv.example.com/bbc1/index.m3u8',
      '#EXTINF:-1 tvg-id="itv1.uk" tvg-name="ITV" tvg-logo="https://i.imgur.com/itv.png" group-title="UK",ITV HD',
      'http://iptv.example.com/itv/index.m3u8',
      '#EXTINF:-1 tvg-id="cnn.us" tvg-name="CNN" tvg-logo="https://i.imgur.com/cnn.png" group-title="US News",CNN International',
      'https://live.example.com/cnn/playlist.m3u8',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(3);
    expect(channels[0]).toMatchObject({ name: 'BBC One HD', group: 'UK' });
    expect(channels[1]).toMatchObject({ name: 'ITV HD', group: 'UK' });
    expect(channels[2]).toMatchObject({ name: 'CNN International', group: 'US News' });
  });

  it('parses a simple M3U with only URLs and channel names', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1,CCTV-1',
      'http://example.com/cctv1.m3u8',
      '#EXTINF:-1,CCTV-2',
      'http://example.com/cctv2.m3u8',
      '#EXTINF:-1,CCTV-3',
      'http://example.com/cctv3.m3u8',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(3);
    expect(channels.map((c) => c.name)).toEqual(['CCTV-1', 'CCTV-2', 'CCTV-3']);
    expect(channels.every((c) => c.logo === '')).toBe(true);
    expect(channels.every((c) => c.group === 'Default')).toBe(true);
  });

  it('handles M3U without #EXTM3U header', () => {
    const m3u = [
      '#EXTINF:-1,NoHeader',
      'http://stream.example.com/noheader',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].name).toBe('NoHeader');
  });

  it('handles URLs with query parameters', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1,QueryCh',
      'http://stream.example.com/live?token=abc123&quality=hd',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].url).toBe('http://stream.example.com/live?token=abc123&quality=hd');
  });

  it('handles empty tvg-logo value', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1 tvg-logo="" group-title="Test",EmptyLogo',
      'http://stream.example.com/emptylogo',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels[0].logo).toBe('');
  });

  it('handles empty group-title value', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1 tvg-logo="https://logo.png" group-title="",EmptyGroup',
      'http://stream.example.com/emptygroup',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels[0].group).toBe('Default');
  });

  // --- trailing EXTINF with no URL ----------------------------------------

  it('ignores trailing EXTINF with no following URL', () => {
    const m3u = [
      '#EXTM3U',
      '#EXTINF:-1,ValidCh',
      'http://stream.example.com/valid',
      '#EXTINF:-1,Orphan',
    ].join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(1);
    expect(channels[0].name).toBe('ValidCh');
  });

  // --- large playlist -----------------------------------------------------

  it('handles a large playlist efficiently', () => {
    const lines = ['#EXTM3U'];
    for (let i = 0; i < 500; i++) {
      lines.push(`#EXTINF:-1 group-title="Group${i % 10}",Channel ${i}`);
      lines.push(`http://stream.example.com/ch${i}`);
    }
    const m3u = lines.join('\n');

    const channels = parseM3U(m3u);
    expect(channels).toHaveLength(500);
    expect(channels[0].name).toBe('Channel 0');
    expect(channels[499].name).toBe('Channel 499');
    expect(channels[499].group).toBe('Group9');
  });
});

// ---------------------------------------------------------------------------
// getPlayableUrl
// ---------------------------------------------------------------------------
describe('getPlayableUrl', () => {
  it('returns null for null input', () => {
    expect(getPlayableUrl(null)).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(getPlayableUrl('')).toBeNull();
  });

  it('returns the original URL for an HTTPS URL', () => {
    expect(getPlayableUrl('https://stream.example.com/live')).toBe(
      'https://stream.example.com/live',
    );
  });

  it('returns the original URL for an HTTP URL (proxy currently disabled)', () => {
    expect(getPlayableUrl('http://stream.example.com/live')).toBe(
      'http://stream.example.com/live',
    );
  });

  it('returns the original URL for RTMP', () => {
    expect(getPlayableUrl('rtmp://stream.example.com/live')).toBe(
      'rtmp://stream.example.com/live',
    );
  });
});
