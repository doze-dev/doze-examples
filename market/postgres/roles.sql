-- A role and a schema of the same name for each service (doze.hcl, container "postgres").

CREATE ROLE identity LOGIN PASSWORD 'identity';
CREATE SCHEMA identity AUTHORIZATION identity;

CREATE ROLE catalog LOGIN PASSWORD 'catalog';
CREATE SCHEMA catalog AUTHORIZATION catalog;

CREATE ROLE orders LOGIN PASSWORD 'orders';
CREATE SCHEMA orders AUTHORIZATION orders;

CREATE ROLE payments LOGIN PASSWORD 'payments';
CREATE SCHEMA payments AUTHORIZATION payments;

CREATE ROLE recommendations LOGIN PASSWORD 'recommendations';
CREATE SCHEMA recommendations AUTHORIZATION recommendations;
