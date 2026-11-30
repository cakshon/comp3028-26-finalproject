import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

mock.module(new URL('../src/models/db.js', import.meta.url), {
    exports: {
        default: mock.fn()
    }
});

const { default: app } = await import('../src/app.js');

test('should return 200 when the server is healthy', async () => {
    const response = await request(app).get('/health');

    assert.equal(response.status, 200);
});