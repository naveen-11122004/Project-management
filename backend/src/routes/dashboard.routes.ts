import { Router } from 'express';
import { getDashboard } from '../controllers/dashboard.controller';

export const dashboardRoutes = Router();

// GET /api/dashboard - Fetches complete home page data from PostgreSQL
dashboardRoutes.get('/', getDashboard);
