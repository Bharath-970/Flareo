import { describe, expect, it, jest } from '@jest/globals';
import { CloudActionsScheduler } from './cloud-actions.scheduler';

describe('CloudActionsScheduler', () => {
  it('dispatches both due scheduled actions and unscheduled approved actions', async () => {
    const service = {
      dispatchScheduledActions: jest.fn(async () => undefined),
      dispatchApprovedActions: jest.fn(async () => undefined),
    } as any;

    const prisma = {} as any;
    const scheduler = new CloudActionsScheduler(service, prisma);

    await scheduler.dispatchScheduled();

    expect(service.dispatchScheduledActions).toHaveBeenCalledTimes(1);
    expect(service.dispatchApprovedActions).toHaveBeenCalledTimes(1);
  });
});
