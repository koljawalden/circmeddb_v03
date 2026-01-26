# CircMedDB

CircMedDB is a Next.js application for visualizing circadian gene expression data.

## Project Structure

The Next.js application is located in the `circmeddb/` directory.

```
CircMedDB/
├── circmeddb/          # Next.js application
│   ├── app/            # Next.js app directory
│   ├── public/         # Static assets
│   ├── package.json    # Dependencies
│   └── ...
├── vercel.json         # Vercel deployment configuration
└── README.md          # This file
```

## Vercel Deployment

This project is configured for Vercel deployment with the root directory set to `circmeddb/`.

**Important:** In your Vercel project settings:
- Go to **Settings** → **General**
- Under **Root Directory**, set it to `circmeddb`
- This tells Vercel where to find your Next.js application

## Environment Variables

Make sure to set the following environment variables in Vercel:

- `NEXT_PUBLIC_SUPABASE_URL` - Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Your Supabase anon key

These can be set in Vercel Dashboard → Project Settings → Environment Variables.

## Local Development

Navigate to the `circmeddb` directory and run:

```bash
cd circmeddb
npm install
npm run dev
```

The application will be available at [http://localhost:3000](http://localhost:3000).

