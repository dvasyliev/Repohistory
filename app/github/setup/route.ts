import { NextResponse, type NextRequest } from "next/server";
import { forgetRepos } from "@/lib/octokit/get-repos";
import { forgetInstallations } from "@/lib/octokit/installation";

export async function GET(request: NextRequest) {
  await Promise.all([forgetRepos(), forgetInstallations()]);
  return NextResponse.redirect(new URL("/", request.url));
}
