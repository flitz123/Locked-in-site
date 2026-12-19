import { verifyOrder } from '../paypal.js';
import { isOrderUsed, markOrderAsUsed } from '../orderStore.js';

const EXPECTED_PRICE = '15.00';
const EXPECTED_CURRENCY = 'USD';
const RELEASE_API =
  'https://api.github.com/repos/flitz123/Locked-in-focus-app/releases/latest';
const PLATFORM_ASSETS = {
  linux: 'Locked-In-Focus-linux-x64.zip',
  macos: 'Locked-In-Focus-macos-arm64.zip',
  windows: 'Locked-In-Focus-windows-x64.zip'
};

async function getReleaseDownloadUrl(platform) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error('GITHUB_TOKEN is not configured');
  }

  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'User-Agent': 'Locked-in-site',
    'X-GitHub-Api-Version': '2022-11-28'
  };
  const releaseResponse = await fetch(RELEASE_API, { headers });
  if (!releaseResponse.ok) {
    throw new Error(`GitHub release lookup failed (${releaseResponse.status})`);
  }

  const release = await releaseResponse.json();
  const asset = release.assets?.find(
    (item) => item.name === PLATFORM_ASSETS[platform]
  );
  if (!asset) {
    throw new Error(`Release asset not found for ${platform}`);
  }

  const assetResponse = await fetch(asset.url, {
    headers: {
      ...headers,
      Accept: 'application/octet-stream'
    },
    redirect: 'manual'
  });
  const location = assetResponse.headers.get('location');
  if (![301, 302, 303, 307, 308].includes(assetResponse.status) || !location) {
    throw new Error(`GitHub asset download URL unavailable (${assetResponse.status})`);
  }

  const downloadUrl = new URL(location);
  if (
    downloadUrl.protocol !== 'https:' ||
    downloadUrl.hostname !== 'release-assets.githubusercontent.com'
  ) {
    throw new Error('GitHub returned an unexpected asset host');
  }

  return downloadUrl.toString();
}

export function createDownloadHandler({
  isOrderUsedFn = isOrderUsed,
  markOrderAsUsedFn = markOrderAsUsed,
  verifyOrderFn = verifyOrder
} = {}) {
  return async function handler(req, res) {
    try {
      const { order, platform } = req.query;
      if (typeof order !== 'string' || !/^[A-Z0-9]+$/.test(order)) {
        return res.status(403).send('Invalid order ID');
      }
      if (
        typeof platform !== 'string' ||
        !Object.prototype.hasOwnProperty.call(PLATFORM_ASSETS, platform)
      ) {
        return res.status(400).send('Select a supported platform');
      }

      if (await isOrderUsedFn(order)) {
        return res.status(403).send('This order has already been used');
      }

      const orderData = await verifyOrderFn(order);
      if (orderData.status !== 'COMPLETED') {
        return res.status(403).send('Payment not completed');
      }

      const purchase = orderData.purchase_units?.[0];
      if (
        purchase?.custom_id !== platform ||
        purchase?.amount?.value !== EXPECTED_PRICE ||
        purchase?.amount?.currency_code !== EXPECTED_CURRENCY
      ) {
        return res.status(403).send('Invalid payment details');
      }

      const link = await getReleaseDownloadUrl(platform);
      if (!(await markOrderAsUsedFn(order))) {
        return res.status(403).send('This order has already been used');
      }

      return res.redirect(302, link);

    } catch (err) {
      console.error('DOWNLOAD ERROR:', err);
      return res.status(500).send('Download could not be prepared');
    }
  };
}

export default createDownloadHandler();

