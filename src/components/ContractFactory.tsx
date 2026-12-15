import React, { useState, useEffect } from "react";
import { Contract, parseEther } from 'ethers';
import { useWallet } from "../contexts/WalletContext"; // <-- Import the new hook
import contractABI from "../abis/ContractFactory.json";
import { contractAddresses } from "../data/contractAddresses";
import { MOCK_CONTRACTS } from "../mockData";
import { SmartContractDraft } from "@/types";

const ContractFactory: React.FC = () => {
    // Get wallet state and functions from context
    const { signer } = useWallet();

    const [factoryContract, setFactoryContract] = useState<Contract | null>(null);
    const [formValues, setFormValues] = useState<Record<string, Record<string, string>>>({});

    // Effect to create contract instance when the signer is available
    useEffect(() => {
        if (signer && contractAddresses.ContractFactory) {
            const abi = Array.isArray(contractABI) ? contractABI : contractABI.abi;
            const contract = new Contract(contractAddresses.ContractFactory, abi, signer);
            setFactoryContract(contract);
        } else {
            setFactoryContract(null);
        }
    }, [signer]); // Re-run when the signer changes

    const handleInputChange = (contractId: string, parameter: string, value: string) => {
        setFormValues(prev => ({
            ...prev,
            [contractId]: {
                ...prev[contractId],
                [parameter]: value,
            }
        }));
    };

    const handleDeploy = async (contractInfo: SmartContractDraft) => {
        if (!factoryContract) {
            alert("Contract factory not initialized. Please connect your wallet.");
            return;
        }

        const contractValues = formValues[contractInfo.id] || {};
        const parameters = contractInfo.parameters || [];
        const args = parameters.map(p => contractValues[p] || '');

        if (args.some((arg, index) =>
            arg === '' && !(contractInfo.contractType === 'ServiceAgreement' && parameters[index] === 'paymentAmount')
        )) {
            alert('Please fill in all parameters.');
            return;
        }

        try {
            const createFunctionName = `create${contractInfo.contractType}`;

            if (!factoryContract.interface.getFunction(createFunctionName)) {
                alert(`Factory function ${createFunctionName} does not exist.`);
                return;
            }

            const txOptions: { value?: bigint } = {};
            const finalArgs = args.map((arg, index) => {
                const paramName = parameters[index];
                if (paramName.includes('proposers') || paramName.includes('executors')) {
                    return arg.split(',').map(a => a.trim());
                }
                if (contractInfo.contractType === 'ServiceAgreement' && paramName === 'paymentAmount') {
                    txOptions.value = parseEther(arg || '0');
                    return undefined;
                }
                return arg;
            }).filter(arg => arg !== undefined);

            const tx = await factoryContract.getFunction(createFunctionName)(...finalArgs, txOptions);
            const receipt = await tx.wait();
            const createdEvent = receipt?.logs
                .map(log => {
                    try {
                        return factoryContract.interface.parseLog(log);
                    } catch {
                        return null;
                    }
                })
                .find(event => event?.name === 'ContractCreated');
            if (!createdEvent) {
                throw new Error('Factory deployment completed without a ContractCreated event.');
            }
            alert(`${contractInfo.contractType} deployed successfully at ${createdEvent.args.contractAddress}.`);
        } catch (error) {
            console.error(error);
            alert(`Error deploying ${contractInfo.contractType}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    };
    
    return (
        <div className="container mx-auto p-4 bg-gray-900 text-white">
            <h1 className="text-3xl font-bold mb-6 text-purple-400">Contract Factory</h1>
            {!contractAddresses.ContractFactory && (
                <p className="mb-6 rounded-lg border border-yellow-700 bg-yellow-950/40 p-3 text-sm text-yellow-200">
                    The reviewed factory has not been configured for this network.
                </p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {MOCK_CONTRACTS.map(c => (
                    <div key={c.id} className="p-6 bg-gray-800 rounded-lg shadow-lg flex flex-col">
                        <div className="flex-grow">
                            <h2 className="text-xl font-semibold mb-2 text-purple-400">{c.contractType}</h2>
                            <p className="text-xs text-gray-400 whitespace-pre-wrap mt-2 mb-4 font-mono bg-gray-900 p-2 rounded">{c.content}</p>
                            
                            {c.parameters.map(param => (
                                <div key={param} className="mb-4">
                                    <label className="block text-sm font-medium text-gray-300 capitalize">{param.replace(/([A-Z])/g, ' $1')}:</label>
                                    <input 
                                        type={/address|admin|treasury|owner|provider|arbiter|beneficiary/i.test(param)
                                            ? "text"
                                            : /delay|supply|token.?id|amount/i.test(param)
                                                ? "number"
                                                : "text"}
                                        value={(formValues[c.id] && formValues[c.id][param]) || ''}
                                        onChange={(e) => handleInputChange(c.id, param, e.target.value)} 
                                        placeholder={`Enter ${param}`}
                                        className="mt-1 block w-full bg-gray-700 border-gray-600 text-white rounded-md shadow-sm p-2 text-sm" 
                                    />
                                </div>
                            ))}
                        </div>
                        <button 
                            onClick={() => handleDeploy(c)} 
                            disabled={!factoryContract} // Disabled if the contract instance isn't ready
                            className="w-full mt-4 bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded transition duration-300 disabled:bg-gray-500">
                        Deploy
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default ContractFactory;
