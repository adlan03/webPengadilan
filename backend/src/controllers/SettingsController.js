import { settingsService } from '../services/SettingsService.js';

export class SettingsController {
  constructor(service = settingsService) {
    this.service = service;
  }

  getSettings = async (req, res, next) => {
    try {
      const settings = await this.service.getSettings();
      res.json({ success: true, data: settings });
    } catch (err) {
      next(err);
    }
  };

  updateSettings = async (req, res, next) => {
    try {
      const updated = await this.service.updateSettings(req.body);
      
      const io = req.app.get('io');
      if (io) {
        io.emit('settings:updated', updated);
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  };
}

export const settingsController = new SettingsController();
