export type DocsTabId =
  | 'overview'
  | 'architecture'
  | 'uml_flows'
  | 'features'
  | 'database'
  | 'api'
  | 'wireframe'
  | 'security'
  | 'testing_ops'

export interface TechStackItem {
  category: string
  name: string
  version: string
  role: string
}

export interface ActorDoc {
  name: string
  type: 'human' | 'external'
  roleDetail: string
  inheritanceOrEndpoint: string
}

export interface UseCaseItemDoc {
  id: string
  zone: 'บุคคลทั่วไป (Public)' | 'สมาชิก (RequireAuth)' | 'ผู้ดูแลระบบ (RequireAdmin)'
  name: string
  routeRef: string
  description: string
  relations: string
}

export interface ProcessFlowDoc {
  id: string
  title: string
  kind: 'Flowchart' | 'Sequence Diagram'
  featureRef: string
  svgPath: string
  sourcePath: string
  summary: string
  steps: string[]
  errorPaths: string
}

export interface FeatureSpecDoc {
  id: string
  name: string
  paths: string
  access: string
  purpose: string
  uiComponents: Array<{ part: string; kind: string; detail: string }>
  userSteps: string[]
  businessRulesAndFormulas: string[]
  formulaExample?: string
  dataRead: string
  dataWrite: string
  specialStates: {
    loading: string
    empty: string
    errorOffline: string
  }
  responsive: string
  limitations: string
  sourceFiles: string[]
  wireframeId: string
  flowId?: string
}

export interface DbTableDoc {
  group: string
  name: string
  migration: string
  columns: string
  relationsAndRls: string
}

export interface EdgeFunctionDoc {
  name: string
  url: string
  authRequirement: string
  secrets: string[]
  limitsAndValidation: string[]
  requestExample: string
  responseExample: string
  errorCodes: string
  sourceFile: string
}

export interface WireframeDoc {
  id: string
  group: string
  title: string
  device: 'แผนผังรวม' | 'Desktop 1440px' | 'Mobile 390px' | 'State พิเศษ'
  routeRef: string
  svgPath: string
  description: string
}

export interface ManualTestCaseDoc {
  id: string
  module: string
  steps: string
  expected: string
}
