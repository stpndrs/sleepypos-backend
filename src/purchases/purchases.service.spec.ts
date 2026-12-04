import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { PurchasesService } from './purchases.service.js';

const prismaMock = {
  purchases: {
    create: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    findUniqueOrThrow: vi.fn(),
  },
  purchasingDetails: {
    findMany: vi.fn(),
    deleteMany: vi.fn(),
    createMany: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
  $transaction: vi.fn(),
};

describe('PurchasesService', () => {
  let service: PurchasesService;

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PurchasesService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<PurchasesService>(PurchasesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('creates a purchase with its nested details', async () => {
    const details = [
      { price: 1000, quantity: 2, units: 'pcs' as const, subtotal: 2000 },
    ];
    prismaMock.purchases.create.mockResolvedValue({ id: 'purchase-1' });

    await service.create({
      code: 'PO-001',
      totalPayyed: 2000,
      purchasingDetails: details,
    });

    expect(prismaMock.purchases.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          code: 'PO-001',
          purchasingDetails: { create: details },
        }),
      }),
    );
  });

  it('syncs purchasing details on update (update/create/delete)', async () => {
    prismaMock.purchases.findUnique.mockResolvedValue({ id: 'purchase-1' });

    const tx = {
      purchases: {
        update: vi.fn().mockResolvedValue({}),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 'purchase-1' }),
      },
      purchasingDetails: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ id: 'detail-1' }, { id: 'detail-2' }]),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        update: vi.fn().mockResolvedValue({}),
        create: vi.fn().mockResolvedValue({}),
      },
    };
    prismaMock.$transaction.mockImplementation(
      async (cb: (client: typeof tx) => unknown) => cb(tx),
    );

    await service.update('purchase-1', {
      code: 'PO-001-EDIT',
      buyerName: 'Ani',
      totalPayyed: 3000,
      paymentProof: null,
      date: '2026-12-04',
      notes: 'edited',
      purchasingDetails: [
        {
          id: 'detail-1',
          price: 1500,
          quantity: 2,
          units: 'pcs',
          subtotal: 3000,
        },
        {
          price: 500,
          quantity: 1,
          units: 'pack',
          subtotal: 500,
        },
      ],
    });

    expect(tx.purchasingDetails.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['detail-2'] }, purchasingId: 'purchase-1' },
    });
    expect(tx.purchasingDetails.update).toHaveBeenCalledWith({
      where: { id: 'detail-1' },
      data: {
        price: 1500,
        quantity: 2,
        units: 'pcs',
        subtotal: 3000,
        productImage: null,
      },
    });
    expect(tx.purchasingDetails.create).toHaveBeenCalledWith({
      data: {
        purchasingId: 'purchase-1',
        price: 500,
        quantity: 1,
        units: 'pack',
        subtotal: 500,
        productImage: null,
      },
    });
  });
});
