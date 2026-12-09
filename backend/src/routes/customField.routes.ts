import { Router } from 'express';
import {
  listCustomFields,
  createCustomField,
  updateCustomField,
  deleteCustomField,
} from '../controllers/customField.controller';

export const customFieldRoutes = Router();

customFieldRoutes.get('/', listCustomFields);
customFieldRoutes.post('/', createCustomField);
customFieldRoutes.patch('/:id', updateCustomField);
customFieldRoutes.delete('/:id', deleteCustomField);
