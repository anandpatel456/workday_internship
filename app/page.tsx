"use client";
import { useState, useEffect } from "react";

export default function Home() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchJobs() {
      try {
        const res = await fetch("/api/jobs", { cache: "no-store" });
        const data = await res.json();
        setJobs(data);
      } catch (e) {
        console.error("Error fetching jobs", e);
      } finally {
        setLoading(false);
      }
    }
    fetchJobs();
  }, []);

  return (
    <div className="p-10 min-h-screen bg-gray-50 text-black">
      <h1 className="text-3xl font-bold mb-6">
      USA Software Engineering Jobs (Workday)
      </h1>

      {loading && <p className="text-gray-500">Fetching jobs...</p>}

      {!loading && jobs.length === 0 && (
        <p className="text-gray-500">No jobs found. Try again later.</p>
      )}

      {!loading && jobs.length > 0 && (
        <div className="space-y-4">
          {jobs.map((job, i) => (
            <div
              key={i}
              className="p-4 border rounded bg-white shadow-sm hover:shadow-md transition"
            >
              <h2 className="text-xl font-semibold">{job.title}</h2>
              <p className="text-gray-600">{job.company}</p>
              <p className="text-gray-500">{job.location}</p>
              <p className="text-sm text-gray-400">{job.postedText}</p>
              <a
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-500 hover:underline text-sm"
              >
                View Job
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
