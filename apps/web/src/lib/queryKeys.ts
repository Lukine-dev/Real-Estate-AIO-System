import type { QueryClient } from '@tanstack/react-query';

export const portfolioKeys = {
  properties: ['properties'] as const,
  propertiesList: (filters?: Record<string, unknown>) =>
    filters ? (['properties', 'list', filters] as const) : (['properties', 'list'] as const),
  propertyDetail: (propertyId: string | null | undefined) =>
    ['properties', propertyId ?? ''] as const,
  units: (propertyId: string | null | undefined) =>
    ['units', propertyId ?? ''] as const,
  unitsFiltered: (propertyId: string | null | undefined, filters?: Record<string, unknown>) =>
    ['units', propertyId ?? '', filters ?? {}] as const,
  clients: ['clients'] as const,
  clientsList: (filters?: Record<string, unknown>) =>
    filters ? (['clients', 'list', filters] as const) : (['clients', 'list'] as const),
  clientDetail: (clientId: string | null | undefined) =>
    ['clients', clientId ?? ''] as const,
  leases: ['leases'] as const,
  leasesList: (filters?: Record<string, unknown>) =>
    filters ? (['leases', 'list', filters] as const) : (['leases', 'list'] as const),
  inquiries: ['inquiries'] as const,
  inquiriesList: (filters?: Record<string, unknown>) =>
    filters ? (['inquiries', 'list', filters] as const) : (['inquiries', 'list'] as const),
  publicProperties: ['public-properties'] as const,
  publicProperty: (slug: string | null | undefined) =>
    ['public-property', slug ?? ''] as const,
};

export interface PortfolioInvalidationScope {
  propertyId?: string | null;
  clientId?: string | null;
  includePublic?: boolean;
}

export async function invalidatePortfolioQueries(
  queryClient: QueryClient,
  scope: PortfolioInvalidationScope = {},
): Promise<void> {
  const tasks: Array<Promise<void>> = [
    queryClient.invalidateQueries({ queryKey: portfolioKeys.properties }),
    queryClient.invalidateQueries({ queryKey: portfolioKeys.clients }),
    queryClient.invalidateQueries({ queryKey: portfolioKeys.leases }),
    queryClient.invalidateQueries({ queryKey: portfolioKeys.inquiries }),
  ];

  if (scope.propertyId) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: portfolioKeys.propertyDetail(scope.propertyId),
      }),
      queryClient.invalidateQueries({
        queryKey: portfolioKeys.units(scope.propertyId),
      }),
    );
  } else {
    tasks.push(queryClient.invalidateQueries({ queryKey: ['units'] }));
  }

  if (scope.clientId) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: portfolioKeys.clientDetail(scope.clientId),
      }),
    );
  }

  if (scope.includePublic !== false) {
    tasks.push(
      queryClient.invalidateQueries({ queryKey: portfolioKeys.publicProperties }),
      queryClient.invalidateQueries({ queryKey: ['public-property'] }),
    );
  }

  await Promise.all(tasks);
}
