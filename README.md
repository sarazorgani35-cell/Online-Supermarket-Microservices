# FreshMart – Supermarché en ligne (Projet WAMS 2026)

Application de supermarché en ligne basée sur une **architecture microservices**.

## Services

| Service | Rôle | Port interne |
|---|---|---|
| frontend-service | Interface web (HTML/JS) | 8081 |
| supermarche-service | Produits, catégories, panier, commandes, paiement (2 instances) | 3001 |
| auth-service | Inscription, connexion, JWT, rôles (CLIENT / ADMIN) | 3003 |
| banque-service | Comptes fictifs, soldes, transactions, interface /banque | 3002 |
| notification-service | Consommateur RabbitMQ (événement order.paid) | - |
| Consul | Service registry + health checks | 8500 |
| Traefik | Reverse proxy + load balancer (Consul Catalog) | 80 / 8080 |
| RabbitMQ | Communication asynchrone | 5672 / 15672 |
| PostgreSQL x3 | Une base par service (supermarche, banque, auth) | - |

## Flux de paiement
1. Le client se connecte (auth-service) et reçoit un JWT.
2. Il remplit son panier et crée une commande (statut EN_ATTENTE).
3. supermarche-service appelle POST /api/payments sur banque-service.
4. SUCCESS : commande CONFIRMEE, stock diminué, événement order.paid publié sur RabbitMQ.
5. REFUSED : commande inchangée, stock inchangé.

## Lancement
Créer un fichier .env à la racine (voir .env.example de chaque service), puis :

    docker compose up -d --build --scale supermarche-service=2

- Site : http://localhost
- Banque : http://localhost/banque
- Consul : http://localhost:8500
- Traefik : http://localhost:8080
- RabbitMQ : http://localhost:15672

## Choix d'architecture
- Un service d'authentification dédié (auth-service) délivre les JWT ; les autres services valident le token avec un secret partagé.
- Chaque microservice possède sa propre base de données (pas de clés étrangères entre services).
- Traefik découvre automatiquement les services via les tags enregistrés dans Consul.
