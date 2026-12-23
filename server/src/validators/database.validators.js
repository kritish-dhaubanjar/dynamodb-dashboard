import { all, connection, restore } from "../schemas/database.joi";

export function validateRestore(req, _res, next) {
  const { error } = restore.validate(req.body);

  if (error) {
    next(error);

    return;
  }

  next();
}

export function validateAll(req, _res, next) {
  const { error } = all.validate(req.body);

  if (error) {
    next(error);

    return;
  }

  next();
}

export function validateConnection(req, _res, next) {
  const { error, value } = connection.validate(req.body);

  if (error) {
    next(error);

    return;
  }

  req.body = value;

  next();
}
