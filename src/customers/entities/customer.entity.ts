export class Customer {
  id: string;
  name: string;
  phoneNumber: string;
  photo: string | null;
  studyProgram: string | null;
  cohortYear: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}