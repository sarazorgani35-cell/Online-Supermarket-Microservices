# Projet WAMS 2026 — Pipeline Microservices

Plateforme de commandes avec paiement en ligne, basée sur une architecture microservices.

## Services
- auth-service : authentification JWT et rôles
- order-service : API REST des commandes
- payment-service : paiement (interface fournisseur)
- notification-worker : notifications asynchrones (RabbitMQ)
- frontend-service : interface web

## Infrastructure
- RabbitMQ (messagerie), Consul (registry), Traefik (reverse proxy / load balancer)