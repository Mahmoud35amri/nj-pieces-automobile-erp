const { body, validationResult } = require('express-validator');

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }
  next();
};

const validateLogin = [
  body('email').isEmail().withMessage('Email invalide').normalizeEmail(),
  body('password').notEmpty().withMessage('Mot de passe requis'),
  handleValidation,
];

const validateRegister = [
  body('name').trim().isLength({ min: 2 }).withMessage('Nom minimum 2 caracteres'),
  body('email').isEmail().withMessage('Email invalide').normalizeEmail(),
  body('password')
    .isLength({ min: 8 }).withMessage('Minimum 8 caracteres')
    .matches(/[A-Z]/).withMessage('Au moins une majuscule')
    .matches(/[0-9]/).withMessage('Au moins un chiffre')
    .matches(/[!@#$%^&*]/).withMessage('Au moins un caractere special (!@#$%^&*)'),
  handleValidation,
];

const validateProduct = [
  body('name').trim().notEmpty().withMessage('Nom requis'),
  body('price').isFloat({ min: 0 }).withMessage('Prix invalide'),
  body('quantity').isInt({ min: 0 }).withMessage('Quantite invalide'),
  handleValidation,
];

const validateClient = [
  body('name').trim().notEmpty().withMessage('Nom requis'),
  body('email').optional().isEmail().withMessage('Email invalide'),
  body('phone').optional().trim(),
  handleValidation,
];

const validateInvoice = [
  body('client_id').isInt().withMessage('Client requis'),
  body('items').isArray({ min: 1 }).withMessage('Au moins un article requis'),
  body('items.*.product_id').isInt().withMessage('Produit invalide'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantite minimum 1'),
  handleValidation,
];

module.exports = {
  validateLogin,
  validateRegister,
  validateProduct,
  validateClient,
  validateInvoice,
};
