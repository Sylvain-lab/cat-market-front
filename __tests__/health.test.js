const request = require('supertest');
const app = require('../server');
const pkg = require('../package.json');

describe('health', () => {
    test('GET /api/health returns version metadata', async () => {
        const res = await request(app).get('/api/health').expect(200);
        expect(res.body).toHaveProperty('code', 200);
        expect(res.body).toHaveProperty('data.status', 'ok');
        expect(res.body).toHaveProperty('data.version', pkg.version);
    });
});

