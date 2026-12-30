import type { ImageSourcePropType } from 'react-native';

const tunaImg = require('../../assets/customer/tuna.jpg');
const redSnapperImg = require('../../assets/customer/red_snapper.jpg');
const prawnsImg = require('../../assets/customer/prawns.jpg');
const mackerelImg = require('../../assets/customer/mackerel.jpg');
const blueCrabImg = require('../../assets/customer/blue_crab.jpg');
const shop1Img = require('../../assets/customer/shop_1.jpg');
const shop2Img = require('../../assets/customer/shop_2.jpg');

export const defaultShopImages: ImageSourcePropType[] = [];

export function resolveFishImage(
  remoteUrl?: string | null,
  nameOrCategory?: string,
  apiOrigin = 'http://localhost:8000',
): ImageSourcePropType {
  if (remoteUrl) {
    const uri = remoteUrl.startsWith('http://') || remoteUrl.startsWith('https://')
      ? remoteUrl
      : `${apiOrigin}${remoteUrl.startsWith('/') ? '' : '/'}${remoteUrl}`;
    return { uri };
  }

  const key = (nameOrCategory ?? '').toLowerCase();
  if (key.includes('prawn') || key.includes('shrimp')) return prawnsImg;
  if (key.includes('snapper') || key.includes('reef')) return redSnapperImg;
  if (key.includes('mackerel') || key.includes('seer')) return mackerelImg;
  if (key.includes('crab') || key.includes('shell')) return blueCrabImg;
  return tunaImg;
}

export function resolveFishermanAvatar(
  remoteUrl?: string | null,
  _idSeed?: string | number,
  apiOrigin = 'http://localhost:8000',
): ImageSourcePropType {
  if (remoteUrl) {
    const uri = remoteUrl.startsWith('http://') || remoteUrl.startsWith('https://')
      ? remoteUrl
      : `${apiOrigin}${remoteUrl.startsWith('/') ? '' : '/'}${remoteUrl}`;
    return { uri };
  }
  return require('../../assets/fishmate/fishmate-icon.png');
}

export function resolveShopImage(
  remoteUrl?: string | null,
  index = 0,
  apiOrigin = 'http://localhost:8000',
): ImageSourcePropType {
  if (remoteUrl) {
    const uri = remoteUrl.startsWith('http://') || remoteUrl.startsWith('https://')
      ? remoteUrl
      : `${apiOrigin}${remoteUrl.startsWith('/') ? '' : '/'}${remoteUrl}`;
    return { uri };
  }
  return index % 2 === 0 ? shop1Img : shop2Img;
}
