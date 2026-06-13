Add this model to prisma/schema.prisma:

model Lookup {
  id         String  @id @default(uuid())
  type       String
  code       String
  parentCode String? @map("parent_code")
  country    String  @default("MY")
  lang       String  @default("en")
  name       String
  sortOrder  Int     @default(0) @map("sort_order")
  isActive   Boolean @default(true) @map("is_active")

  @@unique([type, code, country, lang])
  @@index([type])
  @@index([type, lang])
  @@index([type, parentCode, lang])
  @@index([country])
  @@map("lookups")
}

Then run:
  npx prisma db push
  npx prisma generate
