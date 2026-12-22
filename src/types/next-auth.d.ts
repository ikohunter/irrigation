import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: number;
      username: string;
      email: string;
      name: string;
      role: "ADMIN" | "USER";
      jabatan: string | null;
      wilayahId: number | null;
      wilayahKode: string | null;
    };
  }

  interface User {
    id: number;
    username: string;
    email: string;
    name: string;
    role: "ADMIN" | "USER";
    jabatan: string | null;
    wilayahId: number | null;
    wilayahKode: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: number;
    username: string;
    role: "ADMIN" | "USER";
    jabatan: string | null;
    wilayahId: number | null;
    wilayahKode: string | null;
  }
}
