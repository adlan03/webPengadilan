import { storageRepository } from '../repositories/StorageManager.js';

export class SettingsService {
  constructor(repository = storageRepository) {
    this.repository = repository;
  }

  async getSettings() {
    return await this.repository.getSettings();
  }

  async updateSettings(newSettings) {
    return await this.repository.updateSettings(newSettings);
  }
}

export const settingsService = new SettingsService();
