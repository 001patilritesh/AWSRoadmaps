from app.core.security.passwords import Argon2PasswordHasher

# Cheap parameters keep the suite fast; production uses the OWASP defaults.
FAST = {"time_cost": 1, "memory_cost": 8 * 1024, "parallelism": 1}


def test_default_hasher_uses_argon2id_with_owasp_parameters() -> None:
    password_hash = Argon2PasswordHasher().hash("correct horse battery")

    assert password_hash.startswith("$argon2id$")
    assert "m=19456,t=2,p=1" in password_hash


def test_verify_accepts_right_and_rejects_wrong_password() -> None:
    hasher = Argon2PasswordHasher(**FAST)
    password_hash = hasher.hash("correct horse battery")

    assert hasher.verify(password_hash, "correct horse battery")
    assert not hasher.verify(password_hash, "Correct horse battery")


def test_hashes_are_salted() -> None:
    hasher = Argon2PasswordHasher(**FAST)

    assert hasher.hash("same password!!") != hasher.hash("same password!!")


def test_garbage_hash_is_rejected_not_raised() -> None:
    hasher = Argon2PasswordHasher(**FAST)

    assert not hasher.verify("not-a-hash", "whatever")
    assert hasher.needs_rehash("not-a-hash")


def test_hashes_with_older_parameters_need_rehash() -> None:
    old = Argon2PasswordHasher(**FAST).hash("correct horse battery")

    assert Argon2PasswordHasher().needs_rehash(old)
    assert not Argon2PasswordHasher(**FAST).needs_rehash(old)
