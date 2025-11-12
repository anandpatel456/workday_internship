import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type JobPosting = {
  title: string;
  company: string;
  location: string;
  url: string;
  dateISO: string | null;
  postedText?: string;
  jobId?: string;
};

// Workday companies with their specific API endpoints and configurations
const WORKDAY_COMPANIES = [
  
  {
    name: "NVIDIA",
    endpoint: "https://nvidia.wd5.myworkdayjobs.com/wday/cxs/nvidia/NVIDIAExternalCareerSite/jobs",
    baseUrl: "https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite"
  },
  {
    name: "Adobe",
    endpoint: "https://adobe.wd5.myworkdayjobs.com/wday/cxs/adobe/external_experienced/jobs",
    baseUrl: "https://adobe.wd5.myworkdayjobs.com/external_experienced"
  },
  {
    name: "Deloitte",
    endpoint: "https://deloitteie.wd3.myworkdayjobs.com/wday/cxs/deloitteie/experienced_professionals/jobs",
    baseUrl: "https://deloitteie.wd3.myworkdayjobs.com/experienced_professionals"
  },
  {
    name: "Labcorp",
    endpoint: "https://labcorp.wd1.myworkdayjobs.com/wday/cxs/labcorp/External/jobs",
    baseUrl: "https://labcorp.wd1.myworkdayjobs.com/External"
  },
  {
    name: "Sanofi",
    endpoint: "https://sanofi.wd3.myworkdayjobs.com/wday/cxs/sanofi/SanofiCareers/jobs",
    baseUrl: "https://sanofi.wd3.myworkdayjobs.com/SanofiCareers"
  },
  {
    name: "Morgan Stanley",
    endpoint: "https://ms.wd5.myworkdayjobs.com/wday/cxs/ms/External/jobs",
    baseUrl: "https://ms.wd5.myworkdayjobs.com/External"
  },
  {
    name: "Workday",
    endpoint: "https://workday.wd5.myworkdayjobs.com/wday/cxs/workday/Workday/jobs",
    baseUrl: "https://workday.wd5.myworkdayjobs.com/Workday"
  },
  {
    name: "Microsoft",
    endpoint: "https://microsoft.wd5.myworkdayjobs.com/wday/cxs/microsoft/Jobs/jobs",
    baseUrl: "https://microsoft.wd5.myworkdayjobs.com/Jobs"
  },
  {
    name: "Google",
    endpoint: "https://google.wd1.myworkdayjobs.com/wday/cxs/google/GoogleCareers/jobs",
    baseUrl: "https://google.wd1.myworkdayjobs.com/GoogleCareers"
  },
  {
    name: "Intel",
    endpoint: "https://intel.wd1.myworkdayjobs.com/wday/cxs/intel/External/jobs",
    baseUrl: "https://intel.wd1.myworkdayjobs.com/External"
  },
  {
    name: "Elevance Health",
    endpoint: "https://elevancehealth.wd1.myworkdayjobs.com/wday/cxs/elevancehealth/carelonglobal_in/jobs",
    baseUrl: "https://elevancehealth.wd1.myworkdayjobs.com/carelonglobal_in"
  },
  {
    name: "Envista Holdings",
    endpoint: "https://envista.wd1.myworkdayjobs.com/wday/cxs/envista/envistacareers/jobs",
    baseUrl: "https://envista.wd1.myworkdayjobs.com/envistacareers"
  },
  {
    name: "Autodesk",
    endpoint: "https://autodesk.wd1.myworkdayjobs.com/wday/cxs/autodesk/Ext/jobs",
    baseUrl: "https://autodesk.wd1.myworkdayjobs.com/Ext"
  },
  {
    name: "Arctic Wolf Networks",
    endpoint: "https://arcticwolf.wd1.myworkdayjobs.com/wday/cxs/arcticwolf/External/jobs",
    baseUrl: "https://arcticwolf.wd1.myworkdayjobs.com/External"
  }
];

// Custom error class for better error handling
class WorkdayFetchError extends Error {
  status: number;
  url: string;

  constructor(message: string, status: number, url: string) {
    super(message);
    this.name = 'WorkdayFetchError';
    this.status = status;
    this.url = url;
  }
}

type WorkdayUrlParts = {
  base: string;
  tenant: string;
  site: string;
};

// --- Helper to extract tenant + site from Workday URL ---
function parseWorkdayUrl(inputUrl: string): WorkdayUrlParts {
  const url = new URL(inputUrl);
  const base = `${url.protocol}//${url.hostname}`;
  const tenant = url.hostname.split(".")[0];
  const parts = url.pathname.split("/").filter(Boolean);
  const site = parts[0] || "External";
  return { base, tenant, site };
}

// --- Helper to normalize date field ---
function pickDateISO(p: Record<string, any>): string | null {
  if (p.postedDateTime) return new Date(p.postedDateTime).toISOString();
  const d = p.postedOn || p.postedDate;
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    return new Date(`${d}T00:00:00Z`).toISOString();
  }
  return null;
}

// --- Core fetcher for each Workday page ---
async function fetchWorkdayJobs(company: { name: string; endpoint: string; baseUrl: string }): Promise<JobPosting[]> {
  const { name, endpoint, baseUrl } = company;
  
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Referer': `${baseUrl}/`,
      },
      body: JSON.stringify({
        limit: 20,
        offset: 0,
        searchText: 'software engineer OR developer OR software',
        locationCountry: 'us',
        workerSubType: 'regular',
        jobFields: ['locations', 'jobDescription', 'jobType', 'timeType', 'timeOff', 'postedOn', 'timeOff', 'primaryLocation']
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new WorkdayFetchError(
        `Failed to fetch from ${name}: ${response.statusText}`, 
        response.status,
        endpoint
      );
    }

    const data = await response.json();
    const postings = data.jobPostings || [];

    return postings.map((job: any) => {
      // Safely parse the date
      let postedDate: Date | null = null;
      let dateISO: string | null = null;
      let postedText = '';
      
      if (job.postedOn) {
        try {
          postedDate = new Date(job.postedOn);
          if (!isNaN(postedDate.getTime())) {
            dateISO = postedDate.toISOString();
            postedText = `Posted ${postedDate.toLocaleDateString()}`;
          }
        } catch (e) {
          console.warn(`Invalid date for ${name} job:`, job.postedOn);
        }
      }

      return {
        title: job.title?.trim() || 'Software Engineer',
        company: name,
        location: job.locationsText || job.primaryLocation || 'Remote',
        url: job.externalPath ? `${baseUrl}${job.externalPath}` : `${baseUrl}/job/${job.externalId || ''}`,
        dateISO,
        postedText,
        jobId: job.externalId || ''
      };
    });
  } catch (error) {
    if (error instanceof WorkdayFetchError) {
      console.error(`[${error.status}] ${error.message} at ${error.url}`);
    } else {
      console.error(`Error fetching jobs from ${name}:`, error);
    }
    return [];
  }
}

// Main GET handler
export async function GET() {
  try {
    const allResults: JobPosting[] = [];

    // Fetch jobs from all companies in parallel
    const fetchPromises = WORKDAY_COMPANIES.map(company =>
      fetchWorkdayJobs(company).catch(error => {
        console.error(`Error fetching from ${company.name}:`, error);
        return [];
      })
    );

    // Wait for all fetches to complete
    const results = await Promise.all(fetchPromises);

    // Flatten the results
    const jobs = results.flat();

    // Filter and sort jobs with location and title filters
    const filteredJobs = jobs
      .filter(job => {
        if (!job) return false;
        const title = job.title?.toLowerCase() || '';
        const location = job.location?.toLowerCase() || '';

        // Check for USA-based locations
        const isUSALocation = 
          // Common USA location indicators
          location.includes('united states') ||
          location.includes('usa') ||
          location.includes('united states of america') ||
          location.includes('us,') || // For locations like "US, CA"
          location.includes(' us') || // For locations like "Remote, US"
          location.endsWith('us') ||
          
          // US state abbreviations (all 50 states + DC)
          /\b(al|ak|az|ar|ca|co|ct|de|fl|ga|hi|id|il|in|ia|ks|ky|la|me|md|ma|mi|mn|ms|mo|mt|ne|nv|nh|nj|nm|ny|nc|nd|oh|ok|or|pa|ri|sc|sd|tn|tx|ut|vt|va|wa|wv|wi|wy|dc)\b/.test(location) ||
          
          // Major US cities (case insensitive)
          /\b(new york|los angeles|chicago|houston|phoenix|philadelphia|san antonio|san diego|dallas|san jose|austin|jacksonville|fort worth|columbus|charlotte|san francisco|indianapolis|seattle|denver|washington|boston|el paso|nashville|detroit|oklahoma city|portland|las vegas|memphis|louisville|baltimore|milwaukee|albuquerque|tucson|fresno|sacramento|mesa|kansas city|atlanta|omaha|colorado springs|raleigh|miami|oakland|minneapolis|tulsa|wichita|new orleans|arlington|cleveland|bakersfield|tampa|honolulu|anaheim|aurora|santa ana|st. louis|riverside|corpus christi|lexington|stockton|pittsburgh|st. paul|cincinnati|anchorage|henderson|greensboro|plano|newark|toledo|lincoln|orlando|chula vista|irvine|fort wayne|jersey city|durham|st. petersburg|laredo|buffalo|madison|lubbock|chandler|scottsdale|reno|glendale|tallahassee|norfolk|winston-salem|chesapeake|garland|irving|hialeah|fremont|boise|richmond|baton rouge|spokane|des moines|tacoma|san bernardino|modesto|fontana|santa clarita|birmingham|oxnard|fayetteville|moreno valley|rochester|glendale|huntington beach|salt lake city|frisco|yuma|mckinney|huntsville|west valley city|columbia|inglewood|grand rapids|knoxville|peoria|mobile|shreveport|augusta|richardson|boise|santa rosa|davenport|lakeland|tallahassee|clarksville|overland park|provo|peoria|waco|springfield|evansville|south bend|fishers|wilmington|charleston|port st. lucie|dearborn|livonia|temecula|new haven|roseville|lakewood|chattanooga|beaumont|green bay|youngstown|gulfport|murfreesboro|boulder|compton|bremerton|binghamton|hagerstown|bowling green|erie|south lyon|sparks|waterbury|santa maria|boulder city|broomfield|santa fe|greenville|columbia|cedar rapids|sioux falls|billings|fargo|anchorage|honolulu|fairbanks|juneau|sitka|ketchikan|wasilla|kenai|kodiak|bethel|nome|barrow|university of alaska)\b/i.test(location) ||
          
          // Remote positions that are open to US candidates
          (location.includes('remote') && 
           (location.includes('us') || 
            location.includes('united states') || 
            location.includes('usa') ||
            location.includes('anywhere in the us') ||
            location.includes('us only'))) ||
            
          // Check for US timezone indicators
          location.includes('est') ||
          location.includes('pst') ||
          location.includes('cst') ||
          location.includes('mst') ||
          location.includes('edt') ||
          location.includes('pdt') ||
          location.includes('cdt') ||
          location.includes('mdt') ||
          
          // Check for US-based remote
          location === 'remote' || // Only include if it's explicitly remote without location
          location === 'us' ||
          location === 'usa';

        // Job title matching - Focused on software engineering roles
        const isSoftwareEngineeringRole = 
          // Common software engineering titles
          (title.includes('software') && (
            title.includes('engineer') ||
            title.includes('developer') ||
            title.includes('architect') ||
            title.includes('scientist')
          )) ||
          // Common abbreviations
          title.includes('sde') || // Software Development Engineer
          title.includes('swe') || // Software Engineer
          title.includes('sdet') || // Software Development Engineer in Test
          title.includes('sre') || // Site Reliability Engineer
          // Specific role types
          title.includes('frontend') ||
          title.includes('front-end') ||
          title.includes('backend') ||
          title.includes('back-end') ||
          title.includes('fullstack') ||
          title.includes('full-stack') ||
          title.includes('devops') ||
          title.includes('platform engineer') ||
          title.includes('cloud engineer') ||
          // Specialized areas
          (title.includes('machine learning') && title.includes('engineer')) ||
          (title.includes('ai') && title.includes('engineer')) ||
          (title.includes('data') && (title.includes('engineer') || title.includes('developer'))) ||
          (title.includes('infrastructure') && title.includes('engineer'));

        // Skip non-engineering roles
        const isNonEngineeringRole = 
          title.includes('manager') ||
          title.includes('director') ||
          title.includes('vp') ||
          title.includes('cto') ||
          title.includes('architect') && !title.includes('software') ||
          title.includes('analyst') && !title.includes('data') ||
          title.includes('consultant') ||
          title.includes('designer') && !title.includes('ux') ||
          title.includes('tester') && !title.includes('sdet') ||
          title.includes('qa') && !title.includes('automation') ||
          title.includes('product') && !title.includes('engineer') ||
          title.includes('project') && !title.includes('engineer') ||
          title.includes('scrum') ||
          title.includes('agile') ||
          title.includes('business') ||
          title.includes('sales') ||
          title.includes('marketing');

        // Skip jobs with non-US locations
        const isNonUSLocation = 
          location.includes('india') ||
          location.includes('canada') ||
          location.includes('uk') ||
          location.includes('london') ||
          location.includes('europe') ||
          location.includes('germany') ||
          location.includes('france') ||
          location.includes('australia') ||
          location.includes('singapore') ||
          location.includes('japan') ||
          location.includes('china') ||
          location.includes('mexico') ||
          location.match(/\b(?:india|canada|uk|germany|france|spain|italy|australia|new zealand|brazil|mexico|japan|china|korea|russia|uae|dubai|qatar|saudi|south africa|nigeria|egypt|kenya|morocco|tunisia|ghana|ethiopia|uganda|tanzania|zimbabwe|zambia|botswana|namibia|mozambique|angola|malawi|zambia|rwanda|burundi|somalia|djibouti|eritrea|sudan|south sudan|chad|cameroon|gabon|congo|dr congo|central african republic|south sudan|sudan|libya|tunisia|algeria|morocco|western sahara|mauritania|mali|niger|chad|sudan|eritrea|djibouti|somalia|ethiopia|kenya|uganda|rwanda|burundi|tanzania|malawi|zambia|zimbabwe|mozambique|madagascar|mauritius|seychelles|comoros|mayotte|reunion|saint helena|sao tome and principe|cape verde|guinea-bissau|guinea|sierra leone|liberia|ivory coast|ghana|togo|benin|nigeria|niger|chad|cameroon|equatorial guinea|gabon|republic of the congo|democratic republic of the congo|angola|namibia|botswana|south africa|lesotho|eswatini|zimbabwe|mozambique|madagascar|mauritius|seychelles|comoros|mayotte|reunion|saint helena|sao tome and principe|cape verde|guinea-bissau|guinea|sierra leone|liberia|ivory coast|ghana|togo|benin|nigeria|niger|chad|cameroon|equatorial guinea|gabon|republic of the congo|democratic republic of the congo|angola|namibia|botswana|south africa|lesotho|eswatini|zimbabwe|mozambique|madagascar|mauritius|seychelles|comoros|mayotte|reunion|saint helena|sao tome and principe)\b/i);

        // Only include software engineering roles that are in USA and not in non-US locations
        return isSoftwareEngineeringRole && !isNonEngineeringRole && isUSALocation && !isNonUSLocation;
      })
      .sort((a, b) => {
        // Sort by date, newest first, with null dates at the end
        if (!a.dateISO && !b.dateISO) return 0;
        if (!a.dateISO) return 1;
        if (!b.dateISO) return -1;
        return new Date(b.dateISO).getTime() - new Date(a.dateISO).getTime();
      });

    console.log(`Found ${filteredJobs.length} jobs after filtering`);
    return NextResponse.json(filteredJobs);

  } catch (error) {
    console.error('Error in jobs API:', error);
    return NextResponse.json(
      { error: 'Failed to fetch jobs', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
