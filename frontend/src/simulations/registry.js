import { lazy } from 'react';
import * as ohm from './physics/ohm.logic';
import * as pendulum from './physics/pendulum.logic';
import * as reflection from './physics/reflection.logic';
import * as indicators from './chemistry/indicators.logic';
import * as ph from './chemistry/ph.logic';
import * as separation from './chemistry/separation.logic';
import * as cell from './biology/plantCell.logic';
import * as digestive from './biology/digestive.logic';
import * as photosynthesis from './biology/photosynthesis.logic';

// simulationKey (stored on each experiment in the database) -> component + analysis.
// Components are lazy-loaded, so a device only downloads the simulation it opens.
// To add an experiment: write <Name>.jsx and <name>.logic.js, then register them here.
export const SIMULATIONS = {
  'physics/ohms-law': { component: lazy(() => import('./physics/OhmsLaw.jsx')), analyse: ohm.analyse },
  'physics/simple-pendulum': { component: lazy(() => import('./physics/SimplePendulum.jsx')), analyse: pendulum.analyse },
  'physics/laws-of-reflection': { component: lazy(() => import('./physics/LawsOfReflection.jsx')), analyse: reflection.analyse },
  'chemistry/acid-base-indicators': { component: lazy(() => import('./chemistry/AcidBaseIndicators.jsx')), analyse: indicators.analyse },
  'chemistry/ph-scale': { component: lazy(() => import('./chemistry/PhScale.jsx')), analyse: ph.analyse },
  'chemistry/separation-of-mixtures': { component: lazy(() => import('./chemistry/SeparationOfMixtures.jsx')), analyse: separation.analyse },
  'biology/plant-cell': { component: lazy(() => import('./biology/PlantCell.jsx')), analyse: cell.analyse },
  'biology/digestive-system': { component: lazy(() => import('./biology/DigestiveSystem.jsx')), analyse: digestive.analyse },
  'biology/photosynthesis': { component: lazy(() => import('./biology/Photosynthesis.jsx')), analyse: photosynthesis.analyse },
};

export const getSimulation = (key) => SIMULATIONS[key] || null;
