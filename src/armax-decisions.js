// Local consequences of campaign.choice in DLC/LesDettesDeNacre/nacre_roster_design.json.
// Each pair leads back to that fighter’s existing ending.
const decisions = {
  nacre_mara_vey: [
    {
      id: 'a',
      label: 'Publier le faux manifeste',
      outcome:
        'À la lecture des noms manquants, les dockers arrêtent un transfert et ramènent deux passagers de Vey-17. Alerté, le Concordat déplace le dernier groupe avant l’arrivée de Mara.',
    },
    {
      id: 'b',
      label: 'Attendre la sortie du dernier groupe',
      outcome:
        'Mara garde le silence jusqu’à ce que le dernier groupe ait franchi la passerelle. Quand elle diffuse le manifeste, le transport qui emporte deux autres passagers a déjà quitté Nacre.',
    },
  ],
  nacre_tavin_rhex: [
    {
      id: 'a',
      label: 'Sacrifier ses accès pour ouvrir la voie',
      outcome:
        'Tavin ouvre la porte avec son ancien identifiant et les secouristes passent avec leurs brancards. Le Concordat révoque ses accès avant qu’il puisse lire le nom du signataire.',
    },
    {
      id: 'b',
      label: 'Garder ses accès jusqu’à la dernière preuve',
      outcome:
        'Tavin retrouve la signature du responsable qui a détourné ses consignes. Le détour imposé aux secouristes fait manquer la première navette aux blessés.',
    },
  ],
  nacre_ilyra_senn: [
    {
      id: 'a',
      label: 'Garder le passage secret',
      outcome:
        'Ilyra conduit les familles volontaires à l’abri par le quai condamné. À l’écart des créanciers, les parents de l’enfant au jeton acceptent de témoigner à huis clos.',
    },
    {
      id: 'b',
      label: 'Révéler les clauses abusives',
      outcome:
        'Ilyra lit en public la clause qui met les familles en gage. Deux agents du centre de transit reconnaissent leur signature et témoignent pour faire annuler les contrats.',
    },
  ],
  nacre_keela_vess: [
    {
      id: 'a',
      label: 'Détruire le contrôleur',
      outcome:
        'Keela détruit le contrôleur et les équipes ouvrent les portes à la main. Les journaux locaux attestent les confinements, mais le nom du donneur d’ordre a disparu avec le boîtier.',
    },
    {
      id: 'b',
      label: 'Isoler le contrôleur et copier les ordres',
      outcome:
        'Les équipes prennent le relais aux portes pendant que Keela copie la mémoire du contrôleur isolé. Elle retrouve la première consigne de confinement et la signature qui l’accompagne.',
    },
  ],
  nacre_ghoran_brakk: [
    {
      id: 'a',
      label: 'Embarquer le coffre des paies',
      outcome:
        'Brakk fait charger le coffre et chaque équipe récupère les salaires retenus. Les blessés attendent la rotation suivante avec les soigneurs de la mine.',
    },
    {
      id: 'b',
      label: 'Réserver le transport aux blessés',
      outcome:
        'Brakk fait embarquer les blessés à la place du coffre. Il inscrit sur chaque fiche de paie la somme que le Concordat doit encore à l’ouvrier.',
    },
  ],
  nacre_neral_vesh: [
    {
      id: 'a',
      label: 'Publier une partie du trajet',
      outcome:
        'Neral publie les horaires de passage à l’ancien quai de livraison. Deux coursiers confirment le détournement du courrier et Neral abandonne ce point de rendez-vous.',
    },
    {
      id: 'b',
      label: 'Préserver le réseau d’exfiltration',
      outcome:
        'Neral fait authentifier les reçus de livraison sans révéler les points de passage. Le témoin à l’enveloppe vide emprunte le même chemin pour quitter Nacre.',
    },
  ],
  nacre_selek_dhan: [
    {
      id: 'a',
      label: 'Copier les archives de Tessère',
      outcome:
        'Selek retrouve dans les anciens rapports les signatures des cadres qui ordonnaient les falsifications. Pendant la copie, la purge efface le registre de la dernière relève.',
    },
    {
      id: 'b',
      label: 'Arrêter la purge sur-le-champ',
      outcome:
        'Selek sauve le registre de la relève et identifie les agents qui ont signé les faux transferts. La copie partielle des archives ne suffit pas à mettre leurs supérieurs en cause.',
    },
  ],
  nacre_varek_hesk: [
    {
      id: 'a',
      label: 'Préserver les enregistrements',
      outcome:
        'Varek conserve les images où on le voit refuser l’ordre de détention. Malgré l’aide de Keela, les ouvriers enfermés attendent que les équipes ouvrent chaque sas à la main.',
    },
    {
      id: 'b',
      label: 'Couper le réseau pour libérer les ouvriers',
      outcome:
        'Varek coupe le réseau et les ouvriers sortent ensemble. Selek sauve quelques images de la relève, mais aucune ne montre qui a donné l’ordre.',
    },
  ],
  nacre_dalo_ruun: [
    {
      id: 'a',
      label: 'Geler les comptes immédiatement',
      outcome:
        'Dalo bloque le virement et récupère la totalité de la somme pour les passagers. L’identité du bénéficiaire final reste inconnue.',
    },
    {
      id: 'b',
      label: 'Suivre le paiement jusqu’au bénéficiaire',
      outcome:
        'Dalo suit le virement jusqu’au responsable de la double facturation. Les intermédiaires ont déjà prélevé leur part quand il récupère le solde.',
    },
  ],
  nacre_nyra_korr: [
    {
      id: 'a',
      label: 'Diffuser la route de secours',
      outcome:
        'Les pilotes de fret suivent la carte de Nyra et récupèrent les équipes isolées sur Tessère. Le Concordat conteste le tracé et les derniers témoins doivent attendre une autre navette.',
    },
    {
      id: 'b',
      label: 'Réserver la route aux derniers témoins',
      outcome:
        'Nyra guide les derniers témoins jusqu’à la digue sans diffuser les coordonnées. Faute de carte, les pilotes de fret attendent son retour pour rejoindre les équipes de Tessère.',
    },
  ],
};

export function armaxDecisions(fighterId) {
  if (typeof fighterId !== 'string' || !Object.hasOwn(decisions, fighterId)) return [];
  return decisions[fighterId].map((option) => ({ ...option }));
}
