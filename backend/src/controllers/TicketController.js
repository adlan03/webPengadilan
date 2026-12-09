import { ticketService } from '../services/TicketService.js';

export class TicketController {
  constructor(service = ticketService) {
    this.service = service;
  }

  getAll = async (req, res, next) => {
    try {
      const { slug } = req.query;
      const tickets = await this.service.getAllTickets(slug);
      res.json({ success: true, data: tickets });
    } catch (err) {
      next(err);
    }
  };

  create = async (req, res, next) => {
    try {
      const { visitorName, whatsapp, frameSlug, photoUrl } = req.body || {};
      const ticket = await this.service.createTicket({
        visitorName,
        whatsapp,
        frameSlug,
        photoUrl
      });

      const io = req.app.get('io');
      if (io) {
        io.emit('ticket:created', ticket);
      }

      res.status(201).json({
        success: true,
        message: 'Nomor antrean berhasil dibuat.',
        data: ticket
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          message: err.message
        });
      }
      next(err);
    }
  };

  delete = async (req, res, next) => {
    try {
      const { id } = req.params;
      await this.service.deleteTicket(id);

      const io = req.app.get('io');
      if (io) {
        io.emit('ticket:deleted', { id });
      }

      res.json({ success: true, message: 'Data pendaftar berhasil dihapus.' });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          message: err.message
        });
      }
      next(err);
    }
  };

  reset = async (req, res, next) => {
    try {
      const { frameSlug } = req.body || {};
      await this.service.clearTickets(frameSlug);

      const io = req.app.get('io');
      if (io) {
        io.emit('tickets:cleared', { frameSlug: frameSlug || null });
      }

      res.json({ success: true, message: 'Daftar pendaftar antrean berhasil direset.' });
    } catch (err) {
      next(err);
    }
  };

  jumpCall = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const { ticketId } = req.body || {};
      const result = await this.service.jumpCallTicket(slug, ticketId);

      const io = req.app.get('io');
      if (io) {
        io.emit('server:time', { serverNow: Date.now() });
        io.emit('queue:called', {
          slug: result.frame.slug,
          frame: result.frame,
          visitorName: result.ticket?.visitorName || ''
        });
        io.emit('frame:updated', result.frame);
        io.emit('tickets:synced', { slug: result.frame.slug, tickets: result.tickets });
      }

      res.json({
        success: true,
        message: `Memanggil antrean ${result.ticket.formattedNumber}.`,
        data: result
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          message: err.message
        });
      }
      next(err);
    }
  };

  startService = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const { ticketId } = req.body || {};
      const result = await this.service.startService(slug, { ticketId });

      const io = req.app.get('io');
      if (io) {
        io.emit('server:time', { serverNow: Date.now() });
        io.emit('frame:updated', result.frame);
        io.emit('tickets:synced', { slug: result.frame.slug, tickets: result.tickets });
      }

      res.json({
        success: true,
        message: 'Status meja kini DALAM LAYANAN.',
        data: result
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          message: err.message
        });
      }
      next(err);
    }
  };

  stopService = async (req, res, next) => {
    try {
      const { slug } = req.params;
      const result = await this.service.stopService(slug);

      const io = req.app.get('io');
      if (io) {
        io.emit('server:time', { serverNow: Date.now() });
        io.emit('frame:updated', result.frame);
        io.emit('tickets:synced', { slug: result.frame.slug, tickets: result.tickets });
      }

      res.json({
        success: true,
        message: 'Pelayanan selesai dicatat.',
        data: result
      });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({
          success: false,
          message: err.message
        });
      }
      next(err);
    }
  };
}

export const ticketController = new TicketController();
