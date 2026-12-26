from logging.config import fileConfig

from alembic import context

from app.database.connection import Base, engine

# Import all existing database models

from app.models.driver_location import (
    DriverLocation,
    LocationHistory
)

from app.models.service_area import ServiceArea


config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)


target_metadata = Base.metadata


def include_object(
    object_,
    name,
    type_,
    reflected,
    compare_to
):

    # Ignore database tables that are not managed
    # by our SQLAlchemy models.

    if (
        type_ == "table"
        and reflected
        and compare_to is None
    ):
        return False

    return True


def run_migrations_offline():

    context.configure(
        url=engine.url.render_as_string(
            hide_password=False
        ),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={
            "paramstyle": "named"
        },
        include_object=include_object,
        compare_type=True
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online():

    with engine.connect() as connection:

        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            include_object=include_object,
            compare_type=True
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():

    run_migrations_offline()

else:

    run_migrations_online()