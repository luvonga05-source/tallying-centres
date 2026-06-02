import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const WARDS = [
  "Lukuyani",
  "Manda-Shivanga",
  "Mwiyala",
  "Kabras Central",
  "Chemuche",
  "Shirere",
];

const POLLING_CENTERS = [
  { name: "Lukuyani Primary School", ward: "Lukuyani", code: "LC001" },
  { name: "Lukuyani Secondary School", ward: "Lukuyani", code: "LC002" },
  { name: "Lukuyani Market", ward: "Lukuyani", code: "LC003" },
  { name: "Lukuyani Health Centre", ward: "Lukuyani", code: "LC004" },
  { name: "Lukuyani Youth Centre", ward: "Lukuyani", code: "LC005" },
  { name: "Lukuyani ACK Church", ward: "Lukuyani", code: "LC006" },
  { name: "Lukuyani Social Hall", ward: "Lukuyani", code: "LC007" },
  { name: "Lukuyani Catholic Church", ward: "Lukuyani", code: "LC008" },
  { name: "Lukuyani Dispensary", ward: "Lukuyani", code: "LC009" },
  { name: "Manda Primary School", ward: "Manda-Shivanga", code: "MS001" },
  { name: "Shivanga Primary School", ward: "Manda-Shivanga", code: "MS002" },
  { name: "Manda Market", ward: "Manda-Shivanga", code: "MS003" },
  { name: "Shivanga Youth Centre", ward: "Manda-Shivanga", code: "MS004" },
  { name: "Manda Community Centre", ward: "Manda-Shivanga", code: "MS005" },
  { name: "Shivanga Secondary School", ward: "Manda-Shivanga", code: "MS006" },
  { name: "Manda SDA Church", ward: "Manda-Shivanga", code: "MS007" },
  { name: "Shivanga Health Centre", ward: "Manda-Shivanga", code: "MS008" },
  { name: "Manda PAG Church", ward: "Manda-Shivanga", code: "MS009" },
  { name: "Mwiyala Primary School", ward: "Mwiyala", code: "MW001" },
  { name: "Mwiyala Secondary School", ward: "Mwiyala", code: "MW002" },
  { name: "Mwiyala Market", ward: "Mwiyala", code: "MW003" },
  { name: "Mwiyala Youth Centre", ward: "Mwiyala", code: "MW004" },
  { name: "Mwiyala Health Centre", ward: "Mwiyala", code: "MW005" },
  { name: "Mwiyala Social Hall", ward: "Mwiyala", code: "MW006" },
  { name: "Mwiyala Catholic Church", ward: "Mwiyala", code: "MW007" },
  { name: "Mwiyala Community Centre", ward: "Mwiyala", code: "MW008" },
  { name: "Mwiyala ACK Church", ward: "Mwiyala", code: "MW009" },
  { name: "Kabras Central Primary", ward: "Kabras Central", code: "KC001" },
  { name: "Kabras Secondary School", ward: "Kabras Central", code: "KC002" },
  { name: "Kabras Market", ward: "Kabras Central", code: "KC003" },
  { name: "Kabras Health Centre", ward: "Kabras Central", code: "KC004" },
  { name: "Kabras Social Hall", ward: "Kabras Central", code: "KC005" },
  { name: "Kabras Youth Centre", ward: "Kabras Central", code: "KC006" },
  { name: "Kabras SDA Church", ward: "Kabras Central", code: "KC007" },
  { name: "Kabras Community Centre", ward: "Kabras Central", code: "KC008" },
  { name: "Kabras Dispensary", ward: "Kabras Central", code: "KC009" },
  { name: "Chemuche Primary School", ward: "Chemuche", code: "CH001" },
  { name: "Chemuche Secondary School", ward: "Chemuche", code: "CH002" },
  { name: "Chemuche Market", ward: "Chemuche", code: "CH003" },
  { name: "Chemuche Health Centre", ward: "Chemuche", code: "CH004" },
  { name: "Chemuche Social Hall", ward: "Chemuche", code: "CH005" },
  { name: "Chemuche Youth Centre", ward: "Chemuche", code: "CH006" },
  { name: "Chemuche ACK Church", ward: "Chemuche", code: "CH007" },
  { name: "Chemuche Catholic Church", ward: "Chemuche", code: "CH008" },
  { name: "Chemuche Community Centre", ward: "Chemuche", code: "CH009" },
  { name: "Shirere Primary School", ward: "Shirere", code: "SH001" },
  { name: "Shirere Secondary School", ward: "Shirere", code: "SH002" },
  { name: "Shirere Market", ward: "Shirere", code: "SH003" },
  { name: "Shirere Health Centre", ward: "Shirere", code: "SH004" },
  { name: "Shirere Social Hall", ward: "Shirere", code: "SH005" },
  { name: "Shirere Youth Centre", ward: "Shirere", code: "SH006" },
  { name: "Shirere SDA Church", ward: "Shirere", code: "SH007" },
  { name: "Shirere Community Centre", ward: "Shirere", code: "SH008" },
  { name: "Shirere PAG Church", ward: "Shirere", code: "SH009" },
  { name: "Shirere Dispensary", ward: "Shirere", code: "SH010" },
  { name: "Shirere ACK Church", ward: "Shirere", code: "SH011" },
  { name: "Shirere Catholic Centre", ward: "Shirere", code: "SH012" },
];

const CANDIDATES = [
  { name: "John Barasa Murumba", party: "UDA", order: 1 },
  { name: "Peter Wekesa Namwamba", party: "ODM", order: 2 },
  { name: "Mary Nekesa Wangila", party: "ANC", order: 3 },
  { name: "David Simiyu Wandabwa", party: "Independent", order: 4 },
];

async function main() {
  console.log("Seeding database...");

  // Seed polling centers
  const centers = await Promise.all(
    POLLING_CENTERS.map((c) =>
      prisma.pollingCenter.upsert({
        where: { code: c.code },
        update: {},
        create: c,
      })
    )
  );
  console.log(`Seeded ${centers.length} polling centers`);

  // Seed candidates
  const candidates = await Promise.all(
    CANDIDATES.map((c) =>
      prisma.candidate.upsert({
        where: { id: c.name.toLowerCase().replace(/\s+/g, "-") },
        update: {},
        create: { id: c.name.toLowerCase().replace(/\s+/g, "-"), ...c },
      })
    )
  );
  console.log(`Seeded ${candidates.length} candidates`);

  // Seed admin
  const adminHash = await bcrypt.hash("Admin@2024!", 12);
  const admin = await prisma.admin.upsert({
    where: { email: "admin@likuyani.go.ke" },
    update: {},
    create: {
      name: "Constituency Admin",
      email: "admin@likuyani.go.ke",
      passwordHash: adminHash,
    },
  });
  console.log(`Seeded admin: ${admin.email}`);

  // Seed one agent per polling center
  for (let i = 0; i < centers.length; i++) {
    const center = centers[i];
    const phone = `07${String(10000000 + i).slice(1)}`;
    const hash = await bcrypt.hash("Agent@2024!", 12);
    await prisma.agent.upsert({
      where: { phone },
      update: {},
      create: {
        name: `Agent ${center.code}`,
        phone,
        passwordHash: hash,
        pollingCenterId: center.id,
      },
    });
  }
  console.log(`Seeded ${centers.length} agents`);

  console.log("Seeding complete!");
  console.log("Admin login: admin@likuyani.go.ke / Admin@2024!");
  console.log("Agent login: 0700000000 (center LC001) / Agent@2024!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
