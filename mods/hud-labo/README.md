# HUD Labo

Thème façon labo holographique (bleu électrique + vert), en clair comme en sombre, pour l'app Claude : grille, anneaux qui tournent lentement, balayage radar, ligne de scan. Aucun logo officiel.

Panneau « HUD · Consommation » : une jauge par limite (fenêtre 5 h, semaine…) avec utilisé, restant et heure de réinitialisation, plus la jauge du contexte. Couleur : vert, puis bleu, ambre au‑delà du seuil, rouge à 100 %. Alerte (toast) au passage du seuil.

Commandes :
- `/hud` : afficher / masquer
- `/hud on` · `/hud off`
- `/hud compact` : barres fines au lieu des cadrans
- `/hud seuil 75` : seuil d'alerte en %
- `/hud contexte on|off`, `/hud alertes on|off`
- `/hud etat` : résumé texte
- `/hud diag` : dit si l'app affiche le panneau et le thème, et sinon pourquoi

Les réglages sont gardés d'une session à l'autre. Les limites n'existent que sur un abonnement Claude et arrivent avec la première réponse.

## Installation

Dans une session Claude Code (terminal) :

```
/plugin install hud-labo --marketplace JmBks/Sherlock-web
```

Depuis un shell : `claude plugin install hud-labo --marketplace JmBks/Sherlock-web`

Dans l'app de bureau : bouton + à côté de la zone de saisie, puis Plugins, Add marketplace avec `JmBks/Sherlock-web`, puis Add plugin.

## Session cloud

Une session qui tourne dans le cloud n'affiche ni le thème ni le panneau : aucun affichage n'y est relié (`/hud diag` répond « surfaces : aucune »). Installez le mod dans une session locale de l'app de bureau.
