import type {
  ArchSupport,
  BrandOrigin,
  Cushioning,
  FinderAnswers,
  FootWidth,
  PlateType,
  RunnerWeightProfile,
  Terrain,
  UseCase,
} from './types';

export function serializeAnswersToHash(answers: FinderAnswers): string {
  const params = new URLSearchParams();

  if (answers.budgetMax !== undefined) {
    params.set('budget', answers.budgetMax === null ? 'any' : String(answers.budgetMax));
  }
  if (answers.use) params.set('use', answers.use);
  if (answers.terrain) params.set('terrain', answers.terrain);
  if (answers.runnerWeight) params.set('rw', answers.runnerWeight);
  if (answers.footWidth) params.set('width', answers.footWidth);
  if (answers.archSupport) params.set('arch', answers.archSupport);
  if (answers.cushioning) params.set('cushion', answers.cushioning);
  if (answers.plate) params.set('plate', answers.plate);
  if (answers.brandOrigin) params.set('origin', answers.brandOrigin);
  if (answers.darkColorOnly) params.set('dark', '1');
  if (answers.standingGymOnly) params.set('dailywear', '1');
  if (answers.nonCarbonOnly) params.set('noncarbon', '1');
  if (answers.brands && answers.brands.length > 0) params.set('brands', answers.brands.join(','));

  const str = params.toString();
  return str ? `#${str}` : '';
}

export function parseAnswersFromHash(hash: string): FinderAnswers {
  const cleaned = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!cleaned) return {};

  const params = new URLSearchParams(cleaned);
  const answers: FinderAnswers = {};

  const terrain = params.get('terrain');
  if (terrain && ['road', 'trail', 'track', 'any'].includes(terrain)) {
    answers.terrain = terrain as Terrain | 'any';
  }

  const use = params.get('use');
  if (use && ['daily', 'recovery', 'tempo', 'race', 'allrounder', 'any'].includes(use)) {
    answers.use = use as UseCase | 'any';
  }

  const budget = params.get('budget');
  if (budget === 'any') {
    answers.budgetMax = null;
  } else if (budget && !Number.isNaN(Number(budget)) && Number(budget) > 0) {
    answers.budgetMax = Number(budget);
  }

  const rw = params.get('rw');
  if (rw && ['standard', 'heavy', 'any'].includes(rw)) {
    answers.runnerWeight = rw as RunnerWeightProfile | 'any';
  }

  const width = params.get('width');
  if (width && ['narrow', 'normal', 'wide', 'any'].includes(width)) {
    answers.footWidth = width as FootWidth | 'any';
  }

  const arch = params.get('arch');
  if (arch && ['neutral', 'stability', 'any'].includes(arch)) {
    answers.archSupport = arch as ArchSupport | 'any';
  }

  const cushion = params.get('cushion');
  if (cushion && ['plush', 'balanced', 'firm', 'any'].includes(cushion)) {
    answers.cushioning = cushion as Cushioning | 'any';
  }

  const plate = params.get('plate');
  if (plate && ['none', 'nylon', 'carbon', 'any'].includes(plate)) {
    answers.plate = plate as PlateType | 'any';
  }

  const origin = params.get('origin');
  if (origin && ['local', 'global', 'any'].includes(origin)) {
    answers.brandOrigin = origin as BrandOrigin | 'any';
  }

  const dark = params.get('dark');
  if (dark === '1' || dark === 'true') {
    answers.darkColorOnly = true;
  }

  const dailywear = params.get('dailywear');
  if (dailywear === '1' || dailywear === 'true') {
    answers.standingGymOnly = true;
  }

  const noncarbon = params.get('noncarbon');
  if (noncarbon === '1' || noncarbon === 'true') {
    answers.nonCarbonOnly = true;
  }

  const brands = params.get('brands');
  if (brands) {
    const parsedBrands = brands
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (parsedBrands.length > 0) {
      answers.brands = parsedBrands;
    }
  }

  return answers;
}

export function answersToCatalogQuery(answers: FinderAnswers): string {
  const params = new URLSearchParams();

  if (answers.terrain && answers.terrain !== 'any') params.set('terrain', answers.terrain);
  if (answers.use && answers.use !== 'any') params.set('use', answers.use);
  if (answers.budgetMax && answers.budgetMax > 0) params.set('maxPrice', String(answers.budgetMax));
  if (answers.runnerWeight === 'heavy') params.set('heavy', '1');
  if (answers.footWidth && answers.footWidth !== 'any') params.set('width', answers.footWidth);
  if (answers.archSupport && answers.archSupport !== 'any') params.set('arch', answers.archSupport);
  if (answers.cushioning && answers.cushioning !== 'any') params.set('cushion', answers.cushioning);
  if (answers.plate && answers.plate !== 'any') params.set('plate', answers.plate);
  if (answers.nonCarbonOnly) params.set('noncarbon', '1');
  if (answers.brandOrigin && answers.brandOrigin !== 'any') params.set('origin', answers.brandOrigin);
  if (answers.brands && answers.brands.length > 0) params.set('brand', answers.brands.join(','));
  if (answers.darkColorOnly) params.set('dark', '1');
  if (answers.standingGymOnly) params.set('dailywear', '1');

  const str = params.toString();
  return str ? `?${str}` : '';
}
