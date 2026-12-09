import { Router } from 'express';
import {
  adminLogin,
  issueToken,
  loginWithMicrosoft,
  logout,
  getCurrentUser,
} from '../controllers/auth.controller';
import { authenticate } from '../middleware/authenticate';

export const authRoutes = Router();

// Dedicated Administrator Login with username and password
authRoutes.post('/admin-login', adminLogin);
authRoutes.post('/token', issueToken);

// Real Microsoft Entra ID Authentication for Employees & Users
authRoutes.post('/microsoft', loginWithMicrosoft);

// Session Termination and Current Profile
authRoutes.post('/logout', authenticate, logout);
authRoutes.get('/me', authenticate, getCurrentUser);
