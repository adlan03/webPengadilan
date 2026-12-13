import { storageRepository } from '../repositories/StorageManager.js';

function sanitizeText(str, maxLength = 300) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/<[^>]*>/g, '')
    .trim()
    .substring(0, maxLength);
}

function sanitizeAssetPath(str) {
  if (typeof str !== 'string') return '';
  const trimmed = str.trim();
  if (trimmed.startsWith('/uploads/') && !trimmed.includes('..')) {
    return trimmed.substring(0, 255);
  }
  return '';
}

export class SettingsService {
  constructor(repository = storageRepository) {
    this.repository = repository;
  }

  async getSettings() {
    return await this.repository.getSettings();
  }

  async updateSettings(newSettings = {}) {
    const clean = {};
    if (newSettings.mainTitle !== undefined) {
      clean.mainTitle = sanitizeText(newSettings.mainTitle, 160);
    }
    if (newSettings.subTitle !== undefined) {
      clean.subTitle = sanitizeText(newSettings.subTitle, 160);
    }
    if (newSettings.agencyBadge !== undefined) {
      clean.agencyBadge = sanitizeText(newSettings.agencyBadge, 160);
    }
    if (newSettings.runningText !== undefined) {
      clean.runningText = sanitizeText(newSettings.runningText, 1200);
    }
    if (newSettings.backgroundImage !== undefined) {
      const safeBg = sanitizeAssetPath(newSettings.backgroundImage);
      if (safeBg) clean.backgroundImage = safeBg;
    }
    if (newSettings.logoUrl !== undefined) {
      const safeLogo = sanitizeAssetPath(newSettings.logoUrl);
      if (safeLogo) clean.logoUrl = safeLogo;
    }
    return await this.repository.updateSettings(clean);
  }
}

export const settingsService = new SettingsService();
