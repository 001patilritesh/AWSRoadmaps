"""Unit of Work abstraction: services commit through this, never through a concrete Session."""

from typing import Protocol


class UnitOfWork(Protocol):
    def commit(self) -> None: ...

    def rollback(self) -> None: ...
