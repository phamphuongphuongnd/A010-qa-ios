import { perfMark, perfStartProfile } from './marks';

// First import of index.ts: the earliest point the app's own JS runs (qa/perf cold-start marks, off by default).
perfMark('bundle');
perfStartProfile();
