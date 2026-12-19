import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.PAYPAL_CLIENT_ID = 'test-client';
process.env.PAYPAL_CLIENT_SECRET = 'test-secret';
process.env.PAYPAL_ENV = 'sandbox';
process.env.GITHUB_TOKEN = 'test-github-token';

const usedOrders = new Set();
const orders = {
  LINUXORDER123: {
    status: 'COMPLETED',
    purchase_units: [{
      custom_id: 'linux',
      amount: { value: '15.00', currency_code: 'USD' }
    }]
  },
  WINDOWSORDER123: {
    status: 'COMPLETED',
    purchase_units: [{
      custom_id: 'windows',
      amount: { value: '15.00', currency_code: 'USD' }
    }]
  },
  MACOSORDER123: {
    status: 'COMPLETED',
    purchase_units: [{
      custom_id: 'macos',
      amount: { value: '15.00', currency_code: 'USD' }
    }]
  },
  PLATFORMMISMATCH1: {
    status: 'COMPLETED',
    purchase_units: [{
      custom_id: 'windows',
      amount: { value: '15.00', currency_code: 'USD' }
    }]
  },
  WRONGPRICE1234: {
    status: 'COMPLETED',
    purchase_units: [{
      custom_id: 'linux',
      amount: { value: '10.00', currency_code: 'USD' }
    }]
  }
};

globalThis.fetch = async (input, options = {}) => {
  const url = String(input);
  if (url.endsWith('/v1/oauth2/token')) {
    return Response.json({ access_token: 'test-paypal-token' });
  }
  if (url.includes('/v2/checkout/orders/')) {
    return Response.json(orders[url.split('/').pop()]);
  }
  if (url.endsWith('/releases/latest')) {
    return Response.json({
      assets: [
        {
          name: 'Locked-In-Focus-linux-x64.zip',
          url: 'https://api.github.com/repos/flitz123/Locked-in-focus-app/releases/assets/1'
        },
        {
          name: 'Locked-In-Focus-windows-x64.zip',
          url: 'https://api.github.com/repos/flitz123/Locked-in-focus-app/releases/assets/2'
        },
        {
          name: 'Locked-In-Focus-macos-arm64.zip',
          url: 'https://api.github.com/repos/flitz123/Locked-in-focus-app/releases/assets/3'
        }
      ]
    });
  }
  if (url.includes('/releases/assets/')) {
    const platform = {
      '1': 'Locked-In-Focus-linux-x64.zip',
      '2': 'Locked-In-Focus-windows-x64.zip',
      '3': 'Locked-In-Focus-macos-arm64.zip'
    }[new URL(url).pathname.split('/').pop()];
    return new Response(null, {
      status: 302,
      headers: {
        location: `https://release-assets.githubusercontent.com/${platform}?sig=test`
      }
    });
  }
  throw new Error(`Unexpected request: ${url}`);
};

const { createDownloadHandler } = await import('./download.js');
const handler = createDownloadHandler({
  isOrderUsedFn: async (order) => usedOrders.has(order),
  markOrderAsUsedFn: async (order) => {
    if (usedOrders.has(order)) return false;
    usedOrders.add(order);
    return true;
  }
});

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    location: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
    redirect(code, location) {
      this.statusCode = code;
      this.location = location;
      return this;
    }
  };
}

test('redirects completed purchases to the selected private release asset', async () => {
  for (const [platform, order, assetName] of [
    ['linux', 'LINUXORDER123', 'Locked-In-Focus-linux-x64.zip'],
    ['windows', 'WINDOWSORDER123', 'Locked-In-Focus-windows-x64.zip'],
    ['macos', 'MACOSORDER123', 'Locked-In-Focus-macos-arm64.zip']
  ]) {
    const res = createResponse();
    await handler({ query: { order, platform } }, res);

    assert.equal(res.statusCode, 302);
    assert.ok(res.location.endsWith(`/${assetName}?sig=test`));
  }
});

test('rejects orders with a different platform or price', async () => {
  const platformResponse = createResponse();
  await handler({
    query: { order: 'PLATFORMMISMATCH1', platform: 'linux' }
  }, platformResponse);
  assert.equal(platformResponse.statusCode, 403);

  const priceResponse = createResponse();
  await handler({
    query: { order: 'WRONGPRICE1234', platform: 'linux' }
  }, priceResponse);
  assert.equal(priceResponse.statusCode, 403);
});

test('does not issue the same order more than once', async () => {
  const res = createResponse();
  await handler({ query: { order: 'LINUXORDER123', platform: 'linux' } }, res);
  assert.equal(res.statusCode, 403);
});
