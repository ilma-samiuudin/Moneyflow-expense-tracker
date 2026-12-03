import bcrypt

# bcrypt only reads the first 72 bytes of a password. Reject longer secrets instead
# of silently truncating them, and never let a long input raise inside a request.
MAX_PASSWORD_BYTES = 72


def _password_bytes(password: str) -> bytes | None:
    data = password.encode("utf-8")
    if not data or len(data) > MAX_PASSWORD_BYTES:
        return None
    return data


def hash_password(password: str) -> str:
    data = _password_bytes(password)
    if data is None:
        raise ValueError("Password must be between 1 and 72 bytes")

    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(data, salt)
    return hashed.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    data = _password_bytes(plain_password)
    if data is None:
        return False

    try:
        return bcrypt.checkpw(data, hashed_password.encode("utf-8"))
    except ValueError:
        # Malformed or unsupported hash stored in the database.
        return False
