import {
  buildPredictionsGetUrl,
  buildPredictionPostBody,
  normalizePredictions,
} from './predictions-client';

describe('predictions-client', () => {
  it('builds GET url with lowercased wallet', () => {
    expect(buildPredictionsGetUrl('0xAbC123')).toBe(
      '/api/world-cup/predictions?walletAddress=0xabc123',
    );
  });

  it('builds GET url without wallet param when wallet is empty', () => {
    expect(buildPredictionsGetUrl('')).toBe('/api/world-cup/predictions');
  });

  it('builds POST body with lowercased wallet', () => {
    expect(buildPredictionPostBody('0xAbC123', 'wc26-A1', 'home')).toEqual({
      walletAddress: '0xabc123',
      matchId: 'wc26-A1',
      prediction: 'home',
    });
  });

  it('normalizes API rows (matchId, not match_id) into a map', () => {
    const rows = [
      { matchId: 'wc26-A1', prediction: 'home' as const },
      { matchId: 'wc26-A2', prediction: 'draw' as const },
    ];
    expect(normalizePredictions(rows)).toEqual({
      'wc26-A1': 'home',
      'wc26-A2': 'draw',
    });
  });

  it('returns empty map for null/undefined rows', () => {
    expect(normalizePredictions(undefined)).toEqual({});
    expect(normalizePredictions(null)).toEqual({});
  });
});
